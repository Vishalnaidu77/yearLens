import { z } from 'zod';

/**
 * Zod schemas used for LangChain structured outputs and post-model validation.
 * Keeping every field strictly typed prevents malformed LLM responses from leaking to the UI.
 */

export const MonthlyPulseItemSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Expected YYYY-MM format'),
  label: z.string().min(1).max(30),
  energyScore: z.number().min(-5).max(5).nullable(),
  dataCoverage: z.enum(['rich', 'partial', 'thin', 'none']),
  summary: z.string().min(1).max(300),
  evidenceIds: z.array(z.string()).default([]),
});

export const InsightOutputSchema = z.object({
  id: z.string().min(1).max(40).optional(),
  category: z.enum(['pattern', 'turning_point', 'blind_spot']),
  title: z.string().min(1).max(140),
  claim: z.string().min(1).max(700),
  whyItMatters: z.string().min(1).max(400),
  honestyNote: z.string().min(1).max(400),
  confidence: z.enum(['strong', 'moderate', 'thin']),
  evidenceIds: z.array(z.string()).default([]),
  timeframe: z.string().max(80).optional().default('Across the year'),
});

export const EvidenceGapSchema = z.object({
  area: z.string().min(1).max(140),
  explanation: z.string().min(1).max(450),
  missingMonths: z.array(z.string()).default([]),
  suggestedInput: z.string().max(260).optional().default(''),
});

export const AnalysisOutputSchema = z.object({
  headline: z.string().min(1).max(160),
  executiveSummary: z.string().min(1).max(1200),
  honestyStatement: z.string().min(1).max(500),
  monthlyPulse: z.array(MonthlyPulseItemSchema).default([]),
  insights: z.array(InsightOutputSchema).min(1).max(16),
  evidenceGaps: z.array(EvidenceGapSchema).default([]),
  suggestedQuestions: z.array(z.string().min(1).max(180)).max(6).default([]),
});

export const ChallengeOutputSchema = z.object({
  updatedStatus: z.enum(['reshaped', 'disputed', 'dismissed']),
  assistantResponse: z.string().min(1).max(900),
  revisedTitle: z.string().min(1).max(140),
  revisedClaim: z.string().min(1).max(700),
  revisedHonestyNote: z.string().min(1).max(450),
  revisedConfidence: z.enum(['strong', 'moderate', 'thin']),
  evidenceIds: z.array(z.string()).default([]),
  whatChanged: z.string().min(1).max(400),
});

export const ChatAnswerSchema = z.object({
  answer: z.string().min(1).max(2000),
  evidenceIds: z.array(z.string()).default([]),
  confidence: z.enum(['strong', 'moderate', 'thin']),
  thinEvidenceNote: z.string().max(400).optional().default(''),
  followUpSuggestions: z.array(z.string().max(160)).max(3).default([]),
});

export const PlanActionSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(200),
  rationale: z.string().min(1).max(360),
  linkedInsightIds: z.array(z.string()).default([]),
  cadence: z.string().min(1).max(80),
  effort: z.enum(['light', 'medium', 'heavy']),
  successSignal: z.string().min(1).max(260),
});

export const PlanThemeSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(120),
  intent: z.string().min(1).max(360),
  linkedInsightIds: z.array(z.string()).default([]),
  actions: z.array(PlanActionSchema).min(1).max(5),
});

export const GuardrailSchema = z.object({
  type: z.enum(['stop', 'protect', 'watch']),
  statement: z.string().min(1).max(260),
  reason: z.string().min(1).max(300),
  linkedInsightIds: z.array(z.string()).default([]),
});

export const PlanOutputSchema = z.object({
  planTitle: z.string().min(1).max(140),
  realityCheck: z.string().min(1).max(500),
  themes: z.array(PlanThemeSchema).min(1).max(4),
  guardrails: z.array(GuardrailSchema).max(6).default([]),
});

export const StorySectionSchema = z.object({
  heading: z.string().min(1).max(120),
  body: z.string().min(1).max(1400),
  highlightStat: z.string().max(120).optional().default(''),
});

export const StoryOutputSchema = z.object({
  title: z.string().min(1).max(140),
  subtitle: z.string().min(1).max(260),
  opening: z.string().min(1).max(700),
  sections: z.array(StorySectionSchema).min(1).max(6),
  memorableMoments: z.array(z.string().min(1).max(240)).max(5).default([]),
  lookingAhead: z.string().min(1).max(500),
  closingLine: z.string().min(1).max(260),
});
