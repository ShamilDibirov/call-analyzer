import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadRecordingDto {
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  manualTranscript?: string;
}
