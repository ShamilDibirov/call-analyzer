export const TRANSCRIPT_NORMALIZATION_PROMPT = `
Normalize help-center call transcripts into concise speaker turns.
Return JSON only. Preserve customer and agent evidence. Do not infer facts that are not present.
`.trim();

export const CUSTOMER_VOICE_SYNTHESIS_PROMPT = `
Write a short first-person statement that the customer might say immediately after the call.
It should capture satisfaction, resolution quality, effort, trust, and willingness to recommend.
Do not provide or imply a numeric NPS score.
`.trim();

export const REASON_EXTRACTION_PROMPT = `
Extract evidence-backed reasons from the transcript. Separate positive drivers from negative drivers.
Flag uncertainty when transcript quality is poor, speakers are unclear, or the outcome is ambiguous.
Return JSON only.
`.trim();

export function buildFeedbackExtractionPrompt(transcript: string) {
  return `
You are analyzing a help-center customer support call.

Task:
1. Infer how the customer would describe the experience immediately after the call.
2. Write a short first-person customer feedback statement.
3. Extract structured rationale, positives, negatives, resolution status, and sentiment trajectory.

Rules:
- Base everything only on transcript evidence.
- Do not ask for, produce, or mention a direct numeric NPS score.
- Keep the customer feedback statement concise and in first person.
- Use deterministic, specific language.
- Return JSON only.

Transcript:
${transcript}
`.trim();
}
