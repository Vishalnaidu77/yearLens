import { z } from 'zod';

export const WorkspaceModeSchema = z.enum(['personal', 'team']);
export const ConfidenceSchema = z.enum(['strong', 'moderate', 'thin']);
export const InsightCategorySchema = z.enum(['pattern', 'turning_point', 'blind_spot']);
export const InsightStatusSchema = z.enum(['active', 'reshaped', 'disputed', 'dismissed']);
export const StoryToneSchema = z.enum(['personal', 'team', 'public']);

export const CreateWorkspaceSchema = z.object({
  mode: WorkspaceModeSchema.default('personal'),
  title: z.string().trim().min(1).max(120).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const LoadSampleSchema = z.object({
  dataset: WorkspaceModeSchema.default('personal'),
});

export const PasteIngestSchema = z.object({
  title: z.string().trim().min(1).max(120).default('Pasted Note'),
  content: z.string().trim().min(1).max(200_000),
  sourceType: z.enum(['journal', 'retro', 'project_log', 'csv', 'ics', 'json']).default('journal'),
  isPrivate: z.boolean().optional().default(false),
});

export const TogglePrivacySchema = z.object({
  isPrivate: z.boolean(),
});

export const PrivacyTermsSchema = z.object({
  terms: z.array(z.string().trim().min(1).max(60)).max(50),
});

export const AnalyzeRequestSchema = z.object({
  force: z.boolean().optional().default(false),
});

export const ChallengeInsightSchema = z.object({
  challenge: z.string().trim().min(3).max(2000),
  preferredAction: z.enum(['reshape', 'dispute', 'dismiss']).optional(),
});

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  focusInsightId: z.string().trim().max(40).optional(),
  stream: z.boolean().optional().default(false),
});

export const GeneratePlanSchema = z.object({
  style: z.enum(['balanced', 'lighter', 'focused']).optional().default('balanced'),
  notes: z.string().trim().max(1000).optional(),
});

export const UpdatePlanActionSchema = z.object({
  actionId: z.string().trim().min(1).max(40),
  status: z.enum(['planned', 'active', 'done', 'deferred']).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  cadence: z.string().trim().min(1).max(80).optional(),
});

export const AddManualPlanActionSchema = z.object({
  themeId: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(200),
  cadence: z.string().trim().min(1).max(80).default('Monthly'),
  effort: z.enum(['light', 'medium', 'heavy']).default('light'),
  successSignal: z.string().trim().max(240).default('Consistent check-in without burnout'),
});

export const UpdatePlanSchema = z.union([
  z.object({ updateAction: UpdatePlanActionSchema }),
  z.object({ addAction: AddManualPlanActionSchema }),
]);

export const GenerateStorySchema = z.object({
  tone: StoryToneSchema.default('personal'),
  includeTitle: z.string().trim().max(120).optional(),
});
