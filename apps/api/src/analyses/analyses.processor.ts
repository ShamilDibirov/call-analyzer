import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ANALYSIS_QUEUE } from '../common/constants';
import { ScoringMode } from '../common/domain.types';
import { AnalysesService } from './analyses.service';

@Processor(ANALYSIS_QUEUE)
export class AnalysesProcessor extends WorkerHost {
  constructor(private readonly analysesService: AnalysesService) {
    super();
  }

  async process(job: Job<{ analysisJobId: string; scoringMode?: ScoringMode }>) {
    await this.analysesService.process(
      job.data.analysisJobId,
      job.data.scoringMode,
    );
  }
}
