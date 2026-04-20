import {
  NormalizedTranscriptSegment,
  TranscriptResult,
} from '../../common/domain.types';
import { TranscriptionProvider } from '../transcription.provider';

const MOCK_TRANSCRIPT = `
Agent: Thanks for calling support. I see you contacted us about the duplicate charge on your renewal.
Customer: Yes, I have been bounced between teams and I am frustrated. I need this fixed because it has been on my card for a week.
Agent: I understand. I checked the billing record and can confirm there was a duplicate authorization.
Customer: That is what I was hoping someone would confirm. I just do not want to chase this again.
Agent: I have removed the duplicate authorization and sent a confirmation email. The pending charge should disappear within two business days.
Customer: Okay, that helps. I wish it had not taken multiple calls, but you were clear and got it moving.
Agent: I am also adding a credit for the inconvenience and a note so billing can monitor the account.
Customer: I appreciate that. I am still annoyed about the earlier runaround, but I feel better now and would probably keep using the service.
`.trim();

export class MockTranscriptionProvider implements TranscriptionProvider {
  async transcribe(fileUrl: string): Promise<TranscriptResult> {
    const segments = this.parseTranscript(
      process.env.MOCK_TRANSCRIPT_TEXT?.trim() || MOCK_TRANSCRIPT,
    );

    return {
      fullText: segments
        .map((segment) => `${segment.speaker}: ${segment.text}`)
        .join('\n'),
      provider: 'mock',
      language: 'en',
      durationMs: Math.max(segments.length * 12000, 30000),
      quality: 0.92,
      segments,
      raw: {
        fileUrl,
        note: 'Mock transcript used because no live transcription provider was configured.',
      },
    };
  }

  private parseTranscript(text: string): NormalizedTranscriptSegment[] {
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
          startMs: index * 12000,
          endMs: index * 12000 + 10000,
          text: content,
        };
      });
  }
}
