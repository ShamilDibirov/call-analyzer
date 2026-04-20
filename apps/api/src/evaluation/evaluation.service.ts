import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import {
  FeedbackExtractionResult,
  NpsPredictionResult,
  TranscriptResult,
} from '../common/domain.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EvaluationService {
  constructor(private readonly prisma: PrismaService) {}

  async persistTranscript(
    analysisJobId: string,
    recordingId: string,
    result: TranscriptResult,
  ) {
    return this.prisma.transcript.create({
      data: {
        analysisJobId,
        recordingId,
        fullText: result.fullText,
        provider: result.provider,
        language: result.language,
        quality: result.quality,
        raw: result.raw as Prisma.InputJsonValue,
        segments: {
          createMany: {
            data: result.segments.map((segment, index) => ({
              speaker: segment.speaker,
              startMs: segment.startMs,
              endMs: segment.endMs,
              text: segment.text,
              order: index,
            })),
          },
        },
      },
      include: { segments: { orderBy: { order: 'asc' } } },
    });
  }

  async persistFeedback(analysisJobId: string, result: FeedbackExtractionResult) {
    return this.prisma.feedbackExtraction.create({
      data: {
        analysisJobId,
        customerFeedbackText: result.customerFeedbackText,
        summary: result.summary,
        customerIssue: result.customerIssue,
        positives: result.positives,
        negatives: result.negatives,
        reasons: result.reasons,
        resolutionStatus: result.resolutionStatus,
        sentiment: result.sentiment,
        confidenceNotes: result.confidenceNotes,
        raw: result.raw as Prisma.InputJsonValue,
      },
    });
  }

  async persistPrediction(analysisJobId: string, result: NpsPredictionResult) {
    return this.prisma.npsPrediction.create({
      data: {
        analysisJobId,
        expectedScore: result.expectedScore,
        distribution010: result.distribution010,
        classDistribution: result.classDistribution,
        confidence: result.confidence,
        uncertaintyNotes: result.uncertaintyNotes,
        rawSimilarities: result.rawSimilarities as Prisma.InputJsonValue,
        calibration: result.calibration,
        scoringMode: result.scoringMode,
        modelVersion: result.modelVersion,
        anchorSetVersion: result.anchorSetVersion,
      },
    });
  }

  async log(
    analysisJobId: string,
    action: string,
    payload?: Prisma.InputJsonValue,
  ) {
    return this.prisma.auditLog.create({
      data: {
        analysisJobId,
        entityType: 'AnalysisJob',
        entityId: analysisJobId,
        action,
        payload,
      },
    });
  }
}
