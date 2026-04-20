import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AnchorSet,
  AnchorStatement,
  AnchorSetMode,
  NpsBucket,
  Prisma,
} from '../generated/prisma/client';
import {
  FeedbackExtractionResult,
  NpsClassDistribution,
  NpsPredictionResult,
  ScoringMode,
  TranscriptResult,
} from '../common/domain.types';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingService } from './embedding.service';

type AnchorSetWithStatements = AnchorSet & {
  statements: AnchorStatement[];
};

type SetProbabilityResult = {
  anchorSetVersion: string;
  probabilities: Record<string, number>;
  similarities: Record<string, number>;
  temperature: number;
  smoothing: number;
};

@Injectable()
export class NpsPredictionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingService,
    private readonly configService: ConfigService,
  ) {}

  async predict(
    extraction: FeedbackExtractionResult,
    transcript: TranscriptResult,
    scoringModeOverride?: ScoringMode,
  ): Promise<NpsPredictionResult> {
    const scoringMode =
      scoringModeOverride ??
      this.configService.get<ScoringMode>('NPS_SCORING_MODE', 'FULL_11');
    const mode =
      scoringMode === 'THREE_BUCKET'
        ? AnchorSetMode.THREE_BUCKET
        : AnchorSetMode.FULL_11;

    const anchorSets = await this.prisma.anchorSet.findMany({
      where: { active: true, mode },
      include: {
        statements: {
          where: { active: true },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (anchorSets.length === 0) {
      throw new Error(
        `No active anchor sets found for mode ${mode}. Run npm run seed or create anchors first.`,
      );
    }

    const [feedbackEmbedding] = await this.embeddings.embedTexts([
      extraction.customerFeedbackText,
    ]);

    const setResults: SetProbabilityResult[] = [];
    for (const anchorSet of anchorSets) {
      const statementVectors = await this.ensureAnchorEmbeddings(
        anchorSet.statements,
      );

      const similarities = anchorSet.statements.map((statement) => ({
        statement,
        similarity: this.cosine(
          feedbackEmbedding,
          statementVectors.get(statement.id) ?? [],
        ),
      }));

      setResults.push(
        mode === AnchorSetMode.THREE_BUCKET
          ? this.scoreThreeBucket(anchorSet, similarities)
          : this.scoreFull010(anchorSet, similarities),
      );
    }

    const distribution010 =
      mode === AnchorSetMode.THREE_BUCKET
        ? this.averageThreeBucketDistribution(setResults)
        : this.averageFullDistribution(setResults);

    const classDistribution = this.toClassDistribution(distribution010);
    const expectedScore = Object.entries(distribution010).reduce(
      (sum, [score, probability]) => sum + Number(score) * probability,
      0,
    );
    const confidence = this.estimateConfidence(distribution010);
    const uncertaintyNotes = this.buildUncertaintyNotes(
      distribution010,
      extraction,
      transcript,
      confidence,
    );

    return {
      expectedScore: Number(expectedScore.toFixed(2)),
      distribution010: this.roundRecord(distribution010),
      classDistribution: this.roundClassDistribution(classDistribution),
      confidence: Number(confidence.toFixed(2)),
      uncertaintyNotes,
      rawSimilarities: setResults,
      calibration: {
        temperature: this.average(setResults.map((item) => item.temperature)),
        smoothing: this.average(setResults.map((item) => item.smoothing)),
        subtractMinSimilarity: true,
      },
      scoringMode: mode,
      modelVersion: this.embeddings.modelVersion,
      anchorSetVersion: setResults
        .map((result) => result.anchorSetVersion)
        .join(', '),
    };
  }

  private async ensureAnchorEmbeddings(statements: AnchorStatement[]) {
    const vectors = new Map<string, number[]>();
    const stale = statements.filter(
      (statement) =>
        !Array.isArray(statement.embedding) ||
        statement.embeddingModel !== this.embeddings.modelVersion,
    );

    for (const statement of statements) {
      if (Array.isArray(statement.embedding)) {
        vectors.set(statement.id, statement.embedding as number[]);
      }
    }

    if (stale.length > 0) {
      const embedded = await this.embeddings.embedTexts(
        stale.map((statement) => statement.text),
      );
      await Promise.all(
        stale.map((statement, index) => {
          const vector = embedded[index];
          vectors.set(statement.id, vector);
          return this.prisma.anchorStatement.update({
            where: { id: statement.id },
            data: {
              embedding: vector as Prisma.InputJsonValue,
              embeddingModel: this.embeddings.modelVersion,
            },
          });
        }),
      );
    }

    return vectors;
  }

  private scoreFull010(
    anchorSet: AnchorSetWithStatements,
    similarities: Array<{ statement: AnchorStatement; similarity: number }>,
  ): SetProbabilityResult {
    const byScore = new Map<number, { weighted: number; weight: number }>();

    for (const item of similarities) {
      if (item.statement.score === null) {
        continue;
      }
      const current = byScore.get(item.statement.score) ?? {
        weighted: 0,
        weight: 0,
      };
      current.weighted += item.similarity * item.statement.weight;
      current.weight += item.statement.weight;
      byScore.set(item.statement.score, current);
    }

    const scoreSimilarities = Object.fromEntries(
      Array.from({ length: 11 }, (_, score) => {
        const value = byScore.get(score);
        return [score, value ? value.weighted / value.weight : -1];
      }),
    ) as Record<string, number>;

    return {
      anchorSetVersion: `${anchorSet.name}@${anchorSet.version}`,
      probabilities: this.softmaxRecord(
        scoreSimilarities,
        anchorSet.temperature,
        anchorSet.smoothing,
      ),
      similarities: scoreSimilarities,
      temperature: anchorSet.temperature,
      smoothing: anchorSet.smoothing,
    };
  }

  private scoreThreeBucket(
    anchorSet: AnchorSetWithStatements,
    similarities: Array<{ statement: AnchorStatement; similarity: number }>,
  ): SetProbabilityResult {
    const byBucket = new Map<NpsBucket, { weighted: number; weight: number }>();

    for (const item of similarities) {
      if (!item.statement.bucket) {
        continue;
      }
      const current = byBucket.get(item.statement.bucket) ?? {
        weighted: 0,
        weight: 0,
      };
      current.weighted += item.similarity * item.statement.weight;
      current.weight += item.statement.weight;
      byBucket.set(item.statement.bucket, current);
    }

    const bucketSimilarities = {
      detractor: this.averageBucket(byBucket, NpsBucket.DETRACTOR),
      passive: this.averageBucket(byBucket, NpsBucket.PASSIVE),
      promoter: this.averageBucket(byBucket, NpsBucket.PROMOTER),
    };

    return {
      anchorSetVersion: `${anchorSet.name}@${anchorSet.version}`,
      probabilities: this.softmaxRecord(
        bucketSimilarities,
        anchorSet.temperature,
        anchorSet.smoothing,
      ),
      similarities: bucketSimilarities,
      temperature: anchorSet.temperature,
      smoothing: anchorSet.smoothing,
    };
  }

  private averageBucket(
    byBucket: Map<NpsBucket, { weighted: number; weight: number }>,
    bucket: NpsBucket,
  ) {
    const value = byBucket.get(bucket);
    return value ? value.weighted / value.weight : -1;
  }

  private softmaxRecord(
    values: Record<string, number>,
    temperature: number,
    smoothing: number,
  ) {
    const entries = Object.entries(values);
    const min = Math.min(...entries.map(([, value]) => value));
    const safeTemperature = Math.max(temperature, 0.01);
    const exponentials = entries.map(([key, value]) => [
      key,
      Math.exp((value - min) / safeTemperature),
    ]) as Array<[string, number]>;
    const total =
      exponentials.reduce((sum, [, value]) => sum + value, 0) +
      smoothing * exponentials.length;

    return Object.fromEntries(
      exponentials.map(([key, value]) => [key, (value + smoothing) / total]),
    ) as Record<string, number>;
  }

  private averageFullDistribution(setResults: SetProbabilityResult[]) {
    const distribution = Object.fromEntries(
      Array.from({ length: 11 }, (_, score) => [score, 0]),
    ) as Record<number, number>;

    for (const result of setResults) {
      for (let score = 0; score <= 10; score += 1) {
        distribution[score] += result.probabilities[String(score)] ?? 0;
      }
    }

    return this.normalizeNumericRecord(
      Object.fromEntries(
        Object.entries(distribution).map(([score, probability]) => [
          Number(score),
          probability / setResults.length,
        ]),
      ),
    );
  }

  private averageThreeBucketDistribution(setResults: SetProbabilityResult[]) {
    const classes = { detractor: 0, passive: 0, promoter: 0 };

    for (const result of setResults) {
      classes.detractor += result.probabilities.detractor ?? 0;
      classes.passive += result.probabilities.passive ?? 0;
      classes.promoter += result.probabilities.promoter ?? 0;
    }

    classes.detractor /= setResults.length;
    classes.passive /= setResults.length;
    classes.promoter /= setResults.length;

    const distribution: Record<number, number> = {
      0: classes.detractor * 0.05,
      1: classes.detractor * 0.07,
      2: classes.detractor * 0.1,
      3: classes.detractor * 0.16,
      4: classes.detractor * 0.18,
      5: classes.detractor * 0.2,
      6: classes.detractor * 0.24,
      7: classes.passive * 0.45,
      8: classes.passive * 0.55,
      9: classes.promoter * 0.45,
      10: classes.promoter * 0.55,
    };

    return this.normalizeNumericRecord(distribution);
  }

  private toClassDistribution(
    distribution010: Record<number, number>,
  ): NpsClassDistribution {
    return {
      detractor: this.sumRange(distribution010, 0, 6),
      passive: this.sumRange(distribution010, 7, 8),
      promoter: this.sumRange(distribution010, 9, 10),
    };
  }

  private sumRange(
    distribution: Record<number, number>,
    start: number,
    end: number,
  ) {
    let sum = 0;
    for (let score = start; score <= end; score += 1) {
      sum += distribution[score] ?? 0;
    }
    return sum;
  }

  private estimateConfidence(distribution010: Record<number, number>) {
    const probabilities = Object.values(distribution010);
    const sorted = [...probabilities].sort((a, b) => b - a);
    const gap = (sorted[0] ?? 0) - (sorted[1] ?? 0);
    const entropy =
      -probabilities.reduce(
        (sum, probability) =>
          probability > 0 ? sum + probability * Math.log(probability) : sum,
        0,
      ) / Math.log(probabilities.length);

    return this.clamp(0.2 + gap * 1.7 + (1 - entropy) * 0.55, 0.05, 0.98);
  }

  private buildUncertaintyNotes(
    distribution010: Record<number, number>,
    extraction: FeedbackExtractionResult,
    transcript: TranscriptResult,
    confidence: number,
  ) {
    const notes: string[] = [];
    const sorted = Object.entries(distribution010).sort(
      (a, b) => b[1] - a[1],
    );
    const topGap = (sorted[0]?.[1] ?? 0) - (sorted[1]?.[1] ?? 0);

    if (transcript.fullText.length < 700) {
      notes.push('Transcript is short, so fewer behavioral signals are available.');
    }
    if (transcript.quality !== undefined && transcript.quality < 0.7) {
      notes.push('Transcript quality is below the preferred threshold.');
    }
    if (extraction.resolutionStatus === 'unknown') {
      notes.push('Resolution status is unclear from the transcript.');
    }
    if (topGap < 0.08) {
      notes.push('The nearest anchor probabilities are close together.');
    }
    if (confidence < 0.45) {
      notes.push('Prediction entropy is high; treat the estimate as directional.');
    }
    if (this.embeddings.modelVersion.startsWith('local-hash')) {
      notes.push(
        'Local hash embeddings are active because no OpenAI API key is configured.',
      );
    }

    return notes.length
      ? notes
      : ['Anchor similarities are separated enough for a moderate-confidence estimate.'];
  }

  private cosine(a: number[], b: number[]) {
    if (a.length === 0 || b.length === 0 || a.length !== b.length) {
      return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let index = 0; index < a.length; index += 1) {
      dot += a[index] * b[index];
      normA += a[index] * a[index];
      normB += b[index] * b[index];
    }

    return normA === 0 || normB === 0
      ? 0
      : dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private normalizeNumericRecord(record: Record<number, number>) {
    const total = Object.values(record).reduce((sum, value) => sum + value, 0);
    if (total === 0) {
      return Object.fromEntries(
        Array.from({ length: 11 }, (_, score) => [score, 1 / 11]),
      ) as Record<number, number>;
    }

    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [Number(key), value / total]),
    ) as Record<number, number>;
  }

  private roundRecord(record: Record<number, number>) {
    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [
        Number(key),
        Number(value.toFixed(4)),
      ]),
    ) as Record<number, number>;
  }

  private roundClassDistribution(classDistribution: NpsClassDistribution) {
    return {
      detractor: Number(classDistribution.detractor.toFixed(4)),
      passive: Number(classDistribution.passive.toFixed(4)),
      promoter: Number(classDistribution.promoter.toFixed(4)),
    };
  }

  private average(values: number[]) {
    return Number(
      (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(4),
    );
  }

  private clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
  }
}
