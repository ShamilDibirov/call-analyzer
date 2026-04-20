import { Module } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { NpsPredictionService } from './nps-prediction.service';

@Module({
  providers: [EmbeddingService, NpsPredictionService],
  exports: [EmbeddingService, NpsPredictionService],
})
export class NpsPredictionModule {}
