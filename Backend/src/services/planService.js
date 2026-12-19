import { randomUUID } from 'node:crypto';
import { runPlanChain } from '../ai/chains/planChain.js';

/**
 * Generates or refreshes the realistic Year-Ahead Plan from current (non-dismissed) insights.
 */
export async function generateWorkspacePlan({ store, workspace, style = 'balanced', notes = '', model }) {
  if (!workspace.analysis) {
    const err = new Error('Run year analysis first so the plan is grounded in your real insights.');
    err.status = 400;
    throw err;
  }

  const plan = await runPlanChain({
    analysis: workspace.analysis,
    style,
    notes,
    mode: workspace.mode,
    model,
  });

  workspace.plan = plan;
  workspace.planStale = false;
  store.touch(workspace);
  return plan;
}

/**
 * Updates an action status/title/cadence or adds a manual user action.
 */
export function updateWorkspacePlan({ store, workspace, payload }) {
  if (!workspace.plan) {
    const err = new Error('Generate a Year-Ahead Plan before editing it.');
    err.status = 400;
    throw err;
  }

  if ('updateAction' in payload) {
    const { actionId, status, title, cadence } = payload.updateAction;
    let found = false;
    for (const theme of workspace.plan.themes) {
      const action = theme.actions.find((a) => a.id === actionId);
      if (action) {
        if (status !== undefined) action.status = status;
        if (title !== undefined) action.title = title;
        if (cadence !== undefined) action.cadence = cadence;
        found = true;
        break;
      }
    }
    if (!found) {
      const err = new Error(`Plan action "${actionId}" not found.`);
      err.status = 404;
      throw err;
    }
  } else if ('addAction' in payload) {
    const { themeId, title, cadence, effort, successSignal } = payload.addAction;
    const theme = workspace.plan.themes.find((t) => t.id === themeId);
    if (!theme) {
      const err = new Error(`Plan theme "${themeId}" not found.`);
      err.status = 404;
      throw err;
    }
    theme.actions.push({
      id: `act_m_${randomUUID().slice(0, 6)}`,
      title,
      rationale: 'Added manually during your reflection.',
      linkedInsightIds: [],
      cadence,
      effort,
      successSignal,
      status: 'planned',
      isManual: true,
    });
  }

  store.touch(workspace);
  return workspace.plan;
}
