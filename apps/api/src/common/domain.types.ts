export type ScoringMode = 'FULL_11' | 'THREE_BUCKET';

export type NormalizedTranscriptSegment = {
  speaker: string;
  startMs: number | null;
  endMs: number | null;
  text: string;
};

export type TranscriptResult = {
  fullText: string;
  provider: string;
  language?: string;
  durationMs?: number;
  quality?: number;
  segments: NormalizedTranscriptSegment[];
  raw?: unknown;
};

export type FeedbackExtractionResult = {
  customerFeedbackText: string;
  summary: string;
  customerIssue?: string;
  positives: string[];
  negatives: string[];
  resolutionStatus: 'resolved' | 'partially_resolved' | 'unresolved' | 'unknown';
  sentiment: {
    start: number;
    end: number;
    volatility: number;
  };
  reasons: string[];
  confidenceNotes: string[];
  raw?: unknown;
};

export type NpsClassDistribution = {
  detractor: number;
  passive: number;
  promoter: number;
};

export type NpsPredictionResult = {
  expectedScore: number;
  distribution010: Record<number, number>;
  classDistribution: NpsClassDistribution;
  confidence: number;
  uncertaintyNotes: string[];
  rawSimilarities: unknown;
  calibration: {
    temperature: number;
    smoothing: number;
    subtractMinSimilarity: boolean;
  };
  scoringMode: ScoringMode;
  modelVersion: string;
  anchorSetVersion: string;
};
