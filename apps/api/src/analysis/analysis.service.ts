import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { openai } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import {
  FeedbackExtractionResult,
  TranscriptResult,
} from '../common/domain.types';
import { buildFeedbackExtractionPrompt } from './analysis.prompts';
import { feedbackExtractionSchema } from './analysis.schemas';

@Injectable()
export class AnalysisService {
  constructor(private readonly configService: ConfigService) {}

  async extractFeedback(
    transcript: TranscriptResult,
  ): Promise<FeedbackExtractionResult> {
    if (this.shouldUseMockAi()) {
      return this.extractWithHeuristics(transcript);
    }

    const result = await generateObject({
      model: openai.chat(
        this.configService.get<string>('OPENAI_GENERATION_MODEL', 'gpt-4.1-mini'),
      ),
      schema: feedbackExtractionSchema,
      temperature: 0,
      prompt: buildFeedbackExtractionPrompt(transcript.fullText),
    });

    return {
      ...result.object,
      raw: {
        finishReason: result.finishReason,
        usage: result.usage,
        warnings: result.warnings,
      },
    };
  }

  private shouldUseMockAi() {
    return (
      this.configService.get<string>('AI_PROVIDER', 'mock') === 'mock' ||
      !this.configService.get<string>('OPENAI_API_KEY')
    );
  }

  private extractWithHeuristics(
    transcript: TranscriptResult,
  ): FeedbackExtractionResult {
    const text = transcript.fullText;
    const normalized = text.toLowerCase();
    const hasResolution =
      /resolved|fixed|removed|sent|confirmation|credit|refund|handled|completed/.test(
        normalized,
      );
    const hasLingeringIssue =
      /still|again|not fixed|unresolved|waiting|chase|runaround|frustrated/.test(
        normalized,
      );
    const strongNegative =
      /angry|furious|cancel|terrible|awful|warn|avoid/.test(normalized);

    const resolutionStatus = hasResolution
      ? hasLingeringIssue
        ? 'partially_resolved'
        : 'resolved'
      : hasLingeringIssue
        ? 'unresolved'
        : 'unknown';

    const positives = [
      hasResolution ? 'Agent confirmed and moved the issue toward resolution.' : '',
      /clear|help|appreciate|better|credit|refund/.test(normalized)
        ? 'Customer acknowledged helpful or clear support during the call.'
        : '',
      /trust|keep using|recommend|satisfied/.test(normalized)
        ? 'Customer expressed some remaining loyalty or willingness to continue.'
        : '',
    ].filter(Boolean);

    const negatives = [
      /frustrated|annoyed|upset|runaround|bounced|multiple calls/.test(normalized)
        ? 'Customer described high effort and frustration before or during the call.'
        : '',
      hasLingeringIssue
        ? 'The customer still had reservations or uncertainty after the interaction.'
        : '',
      strongNegative
        ? 'Transcript contains strong dissatisfaction language.'
        : '',
    ].filter(Boolean);

    const start = strongNegative || hasLingeringIssue ? -0.65 : -0.15;
    const end = hasResolution ? (hasLingeringIssue ? 0.25 : 0.65) : -0.45;
    const volatility = Math.min(1, Math.abs(end - start) + negatives.length * 0.08);

    return {
      customerFeedbackText: hasResolution
        ? 'I was frustrated by the effort it took, but the agent understood the issue and helped move it toward a resolution.'
        : 'I left the call uncertain and frustrated because my issue was not clearly resolved.',
      summary:
        'The customer contacted support about a service issue, expressed frustration about effort and delay, and evaluated the experience based on whether the agent moved the issue toward resolution.',
      customerIssue: this.extractLikelyIssue(text),
      positives: positives.length
        ? positives
        : ['The transcript contains at least some support engagement.'],
      negatives: negatives.length
        ? negatives
        : ['No strong negative driver was explicit in the transcript.'],
      resolutionStatus,
      sentiment: { start, end, volatility },
      reasons: [
        'Customer effort, resolution clarity, and trust signals were extracted from transcript language.',
        'The generated feedback remains qualitative so NPS is mapped later with semantic anchors.',
      ],
      confidenceNotes:
        transcript.quality && transcript.quality < 0.65
          ? ['Transcript quality is low; treat downstream probabilities as uncertain.']
          : ['Mock or heuristic extraction used for local MVP testing.'],
      raw: { heuristic: true, provider: transcript.provider },
    };
  }

  private extractLikelyIssue(text: string) {
    const firstCustomerLine = text
      .split('\n')
      .find((line) => line.toLowerCase().startsWith('customer:'));
    return firstCustomerLine?.replace(/^customer:\s*/i, '').slice(0, 280);
  }
}
