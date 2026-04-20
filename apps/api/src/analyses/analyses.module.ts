import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ANALYSIS_QUEUE } from '../common/constants';
import { AnalysisModule } from '../analysis/analysis.module';
import { EvaluationModule } from '../evaluation/evaluation.module';
import { NpsPredictionModule } from '../nps-prediction/nps-prediction.module';
import { TranscriptionModule } from '../transcription/transcription.module';
import { AnalysesController } from './analyses.controller';
import { AnalysesProcessor } from './analyses.processor';
import { AnalysesService } from './analyses.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: ANALYSIS_QUEUE }),
    TranscriptionModule,
    AnalysisModule,
    NpsPredictionModule,
    EvaluationModule,
  ],
  controllers: [AnalysesController],
  providers: [AnalysesService, AnalysesProcessor],
  exports: [AnalysesService],
})
export class AnalysesModule {}
