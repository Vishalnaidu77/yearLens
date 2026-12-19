import { PlanOutputSchema } from '../../schemas/aiOutputs.js';
import { createOpenRouterModel } from '../openRouterClient.js';
import { PLAN_PROMPT, SCHEMA_HINTS } from '../prompts.js';
import { invokeStructured } from '../structuredRunner.js';

/**
 * Generates a realistic Year-Ahead Plan derived strictly from active/reshaped/disputed insights.
 */
export async function runPlanChain({ analysis, style = 'balanced', notes = '', mode = 'personal', model: injectedModel }) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.3, maxTokens: 2800 });

  const usableInsights = (analysis?.insights || []).filter((i) => i.status !== 'dismissed');
  const validInsightIds = new Set(usableInsights.map((i) => i.id));

  const insightsBlock = usableInsights
    .map(
      (i) =>
        `[${i.id}|${i.category}|status:${i.status}|confidence:${i.confidence}] ${i.title}\n  Claim: ${i.claim}\n  Why it matters: ${i.whyItMatters}`
    )
    .join('\n\n');

  const gapsBlock = (analysis?.evidenceGaps || [])
    .map((g) => `- ${g.area}: ${g.explanation}`)
    .join('\n') || 'None recorded.';

  const messages = await PLAN_PROMPT.formatMessages({
    mode,
    style,
    notes: notes || 'Keep it realistic, humane, and tied to actual evidence.',
    insightsBlock: insightsBlock || 'No insights available.',
    gapsBlock,
  });

  const raw = await invokeStructured({
    model,
    messages,
    schema: PlanOutputSchema,
    schemaHint: SCHEMA_HINTS.plan,
  });

  // Normalize stable IDs & strip invalid insight links
  let themeCounter = 0;
  let actionCounter = 0;
  const themes = raw.themes.map((theme) => {
    themeCounter += 1;
    return {
      id: `thm_${String(themeCounter).padStart(2, '0')}`,
      title: theme.title,
      intent: theme.intent,
      linkedInsightIds: (theme.linkedInsightIds || []).filter((id) => validInsightIds.has(id)),
      actions: theme.actions.map((act) => {
        actionCounter += 1;
        return {
          id: `act_${String(actionCounter).padStart(3, '0')}`,
          title: act.title,
          rationale: act.rationale,
          linkedInsightIds: (act.linkedInsightIds || []).filter((id) => validInsightIds.has(id)),
          cadence: act.cadence,
          effort: act.effort,
          successSignal: act.successSignal,
          status: 'planned',
          isManual: false,
        };
      }),
    };
  });

  const guardrails = (raw.guardrails || []).map((g, idx) => ({
    id: `grd_${String(idx + 1).padStart(2, '0')}`,
    ...g,
    linkedInsightIds: (g.linkedInsightIds || []).filter((id) => validInsightIds.has(id)),
  }));

  return {
    planTitle: raw.planTitle,
    realityCheck: raw.realityCheck,
    style,
    themes,
    guardrails,
    generatedAt: new Date().toISOString(),
  };
}
