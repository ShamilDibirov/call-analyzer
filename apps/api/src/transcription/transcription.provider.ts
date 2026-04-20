import { TranscriptResult } from '../common/domain.types';

export interface TranscriptionProvider {
  transcribe(fileUrl: string): Promise<TranscriptResult>;
}
