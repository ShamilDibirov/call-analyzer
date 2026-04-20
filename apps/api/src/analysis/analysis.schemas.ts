import { z } from 'zod';

export const feedbackExtractionSchema = z.object({
  customerFeedbackText: z.string().min(8),
  summary: z.string().min(8),
  customerIssue: z.string().optional(),
  positives: z.array(z.string()).default([]),
  negatives: z.array(z.string()).default([]),
  resolutionStatus: z.enum([
    'resolved',
    'partially_resolved',
    'unresolved',
    'unknown',
  ]),
  sentiment: z.object({
    start: z.number().min(-1).max(1),
    end: z.number().min(-1).max(1),
    volatility: z.number().min(0).max(1),
  }),
  reasons: z.array(z.string()).default([]),
  confidenceNotes: z.array(z.string()).default([]),
});

export type FeedbackExtractionSchema = z.infer<typeof feedbackExtractionSchema>;
