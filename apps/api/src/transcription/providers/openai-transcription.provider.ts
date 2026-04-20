import { openai } from '@ai-sdk/openai';
import { experimental_transcribe as transcribe } from 'ai';
import { TranscriptResult } from '../../common/domain.types';
import { TranscriptionProvider } from '../transcription.provider';

export class OpenAiTranscriptionProvider implements TranscriptionProvider {
  constructor(private readonly model = 'gpt-4o-mini-transcribe') {}

  async transcribe(fileUrl: string): Promise<TranscriptResult> {
    const result = await transcribe({
      model: openai.transcription(this.model),
      audio: new URL(fileUrl),
      providerOptions: {
        openai: {
          temperature: 0,
          prompt:
            'Transcribe a customer support/help-center call. Preserve turns and avoid inventing speaker labels.',
        },
      },
    });

    return {
      fullText: result.text,
      provider: `openai:${this.model}`,
      language: result.language,
      durationMs: result.durationInSeconds
        ? Math.round(result.durationInSeconds * 1000)
        : undefined,
      quality: 0.8,
      segments:
        result.segments?.map((segment, index) => ({
          speaker: 'unknown',
          startMs: Math.round(segment.startSecond * 1000),
          endMs: Math.round(segment.endSecond * 1000),
          text: segment.text.trim(),
        })) ?? [],
      raw: {
        warnings: result.warnings,
        responses: result.responses,
        providerMetadata: result.providerMetadata,
      },
    };
  }
}
