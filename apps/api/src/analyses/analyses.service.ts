import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ANALYSIS_QUEUE } from '../common/constants';
import { ScoringMode } from '../common/domain.types';
import { AnalysisService } from '../analysis/analysis.service';
import { EvaluationService } from '../evaluation/evaluation.service';
import { NpsPredictionService } from '../nps-prediction/nps-prediction.service';
import { PrismaService } from '../prisma/prisma.service';
import { TranscriptionService } from '../transcription/transcription.service';
import { StartAnalysisDto } from './dto/start-analysis.dto';

@Injectable()
export class AnalysesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transcriptionService: TranscriptionService,
    private readonly analysisService: AnalysisService,
    private readonly npsPredictionService: NpsPredictionService,
    private readonly evaluationService: EvaluationService,
    @InjectQueue(ANALYSIS_QUEUE)
    private readonly analysisQueue: Queue<{
      analysisJobId: string;
      scoringMode?: ScoringMode;
    }>,
  ) {}

  async start(id: string, dto: StartAnalysisDto) {
    const job = await this.prisma.analysisJob.findUnique({ where: { id } });
    if (!job) {
      throw new NotFoundException(`Analysis job ${id} was not found.`);
    }

    if (job.status === 'COMPLETED' || job.status === 'RUNNING') {
      return this.get(id);
    }

    await this.prisma.analysisJob.update({
      where: { id },
      data: {
        status: 'QUEUED',
        error: null,
        startedAt: null,
        completedAt: null,
      },
    });

    await this.analysisQueue.add(
      'process-analysis',
      { analysisJobId: id, scoringMode: dto.scoringMode },
      {
        attempts: 1,
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    );

    await this.evaluationService.log(id, 'queued', {
      scoringMode: dto.scoringMode ?? 'config_default',
    });

    return this.get(id);
  }

  async get(id: string) {
    const job = await this.prisma.analysisJob.findUnique({
      where: { id },
      include: {
        recording: true,
        transcript: {
          include: { segments: { orderBy: { order: 'asc' } } },
        },
        feedbackExtraction: true,
        npsPrediction: true,
      },
    });

    if (!job) {
      throw new NotFoundException(`Analysis job ${id} was not found.`);
    }

    return job;
  }

  async getResult(id: string) {
    const job = await this.get(id);
    return {
      id: job.id,
      status: job.status,
      error: job.error,
      recording: job.recording,
      transcript: job.transcript,
      feedbackExtraction: job.feedbackExtraction,
      npsPrediction: job.npsPrediction,
    };
  }

  async process(analysisJobId: string, scoringMode?: ScoringMode) {
    const job = await this.prisma.analysisJob.findUnique({
      where: { id: analysisJobId },
      include: { recording: true },
    });

    if (!job) {
      throw new NotFoundException(`Analysis job ${analysisJobId} was not found.`);
    }

    await this.prisma.analysisJob.update({
      where: { id: analysisJobId },
      data: {
        status: 'RUNNING',
        startedAt: new Date(),
        error: null,
      },
    });
    await this.evaluationService.log(analysisJobId, 'started');

    try {
      const transcript = await this.transcriptionService.transcribeRecording(
        job.recording,
      );
      await this.evaluationService.persistTranscript(
        analysisJobId,
        job.recordingId,
        transcript,
      );
      await this.evaluationService.log(analysisJobId, 'transcribed', {
        provider: transcript.provider,
        segmentCount: transcript.segments.length,
        quality: transcript.quality,
      });

      const extraction =
        await this.analysisService.extractFeedback(transcript);
      await this.evaluationService.persistFeedback(analysisJobId, extraction);
      await this.evaluationService.log(analysisJobId, 'feedback_extracted', {
        resolutionStatus: extraction.resolutionStatus,
        positiveCount: extraction.positives.length,
        negativeCount: extraction.negatives.length,
      });

      const prediction = await this.npsPredictionService.predict(
        extraction,
        transcript,
        scoringMode,
      );
      await this.evaluationService.persistPrediction(analysisJobId, prediction);
      await this.evaluationService.log(analysisJobId, 'nps_predicted', {
        expectedScore: prediction.expectedScore,
        confidence: prediction.confidence,
        scoringMode: prediction.scoringMode,
      });

      await this.prisma.analysisJob.update({
        where: { id: analysisJobId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown analysis failure';
      await this.prisma.analysisJob.update({
        where: { id: analysisJobId },
        data: {
          status: 'FAILED',
          error: message,
          completedAt: new Date(),
        },
      });
      await this.evaluationService.log(analysisJobId, 'failed', { message });
      throw error;
    }
  }
}
