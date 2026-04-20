import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { SUPPORTED_AUDIO_MIME_TYPES } from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { UploadRecordingDto } from './dto/upload-recording.dto';

@Injectable()
export class UploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async createRecordingAndJob(
    file: Express.Multer.File | undefined,
    dto: UploadRecordingDto,
  ) {
    const manualTranscript = dto.manualTranscript?.trim();
    if (!file && !manualTranscript) {
      throw new BadRequestException(
        'Upload an audio file or provide a manual transcript.',
      );
    }

    if (file && !SUPPORTED_AUDIO_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        `Unsupported file type ${file.mimetype}. Upload an audio or mp4 recording.`,
      );
    }

    const stored = file
      ? await this.storageService.uploadRecording(file)
      : {
          key: `manual-transcripts/${Date.now()}.txt`,
          url: 'manual://transcript',
        };

    const recording = await this.prisma.recording.create({
      data: {
        filename: file?.originalname ?? 'manual-transcript.txt',
        originalFilename: file?.originalname,
        mimeType: file?.mimetype ?? 'text/plain',
        storageKey: stored.key,
        storageUrl: stored.url,
        metadata: manualTranscript
          ? ({
              manualTranscript,
              source: file ? 'upload_with_manual_transcript' : 'manual',
            } satisfies Prisma.InputJsonValue)
          : undefined,
      },
    });

    const job = await this.prisma.analysisJob.create({
      data: {
        recordingId: recording.id,
        auditLogs: {
          create: {
            entityType: 'AnalysisJob',
            entityId: recording.id,
            action: 'created_from_upload',
            payload: {
              recordingId: recording.id,
              hasFile: Boolean(file),
              hasManualTranscript: Boolean(manualTranscript),
            },
          },
        },
      },
    });

    return {
      analysisId: job.id,
      recordingId: recording.id,
      status: job.status,
      recording,
    };
  }
}
