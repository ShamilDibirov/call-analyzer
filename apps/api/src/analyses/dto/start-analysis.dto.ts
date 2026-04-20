import { IsIn, IsOptional } from 'class-validator';
import type { ScoringMode } from '../../common/domain.types';

export class StartAnalysisDto {
  @IsOptional()
  @IsIn(['FULL_11', 'THREE_BUCKET'])
  scoringMode?: ScoringMode;
}
