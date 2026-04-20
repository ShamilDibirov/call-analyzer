import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Recording } from '../generated/prisma/client';
import {
  NormalizedTranscriptSegment,
  TranscriptResult,
} from '../common/domain.types';
import { MockTranscriptionProvider } from './providers/mock-transcription.provider';
import { OpenAiTranscriptionProvider } from './providers/openai-transcription.provider';
import { TranscriptionProvider } from './transcription.provider';

@Injectable()
export class TranscriptionService {
  constructor(private readonly configService: ConfigService) {}

  async transcribeRecording(recording: Recording): Promise<TranscriptResult> {
    const manualTranscript = this.getManualTranscript(recording);
    if (manualTranscript) {
      return this.transcribeManualText(manualTranscript);
    }

    return this.getProvider().transcribe(recording.storageUrl);
  }

  private getProvider(): TranscriptionProvider {
    const provider = this.configService.get<string>(
      'TRANSCRIPTION_PROVIDER',
      'mock',
    );

    if (provider === 'openai' && this.configService.get('OPENAI_API_KEY')) {
      return new OpenAiTranscriptionProvider(
        this.configService.get<string>(
          'OPENAI_TRANSCRIPTION_MODEL',
          'gpt-4o-mini-transcribe',
        ),
      );
    }

    if (provider === 'deepgram' || provider === 'assemblyai') {
      return new MockTranscriptionProvider();
    }

    return new MockTranscriptionProvider();
  }

  private getManualTranscript(recording: Recording): string | undefined {
    const metadata = recording.metadata as
      | { manualTranscript?: unknown }
      | null
      | undefined;
    return typeof metadata?.manualTranscript === 'string'
      ? metadata.manualTranscript.trim()
      : undefined;
  }

  private transcribeManualText(text: string): TranscriptResult {
    const segments = this.parseManualTranscript(text);

    return {
      fullText: segments
        .map((segment) => `${segment.speaker}: ${segment.text}`)
        .join('\n'),
      provider: 'manual',
      language: 'en',
      durationMs: Math.max(segments.length * 10000, 20000),
      quality: 1,
      segments,
      raw: { source: 'manualTranscript' },
    };
  }

  private parseManualTranscript(text: string): NormalizedTranscriptSegment[] {
    return text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const [speakerCandidate, ...rest] = line.split(':');
        const hasSpeaker = rest.length > 0;
        const speaker = hasSpeaker ? speakerCandidate.trim() : 'unknown';
        const content = hasSpeaker ? rest.join(':').trim() : line;

        return {
          speaker,
          startMs: index * 10000,
          endMs: index * 10000 + 9000,
          text: content,
        };
      });
  }
}
