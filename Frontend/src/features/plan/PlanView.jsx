import { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Plus, RefreshCw, Shield, Sparkles } from 'lucide-react';
import { api } from '../../api/client.js';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';

export function PlanView() {
  const { workspace, setWorkspace, setStage, loadingMap, setBusy, notify } = useWorkspace();
  const [style, setStyle] = useState('balanced');
  const [notes, setNotes] = useState('');
  const [addingThemeId, setAddingThemeId] = useState(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualCadence, setManualCadence] = useState('Monthly');

  if (!workspace) return null;

  async function handleGenerate() {
    setBusy('plan', true);
    try {
      const res = await api.generatePlan(workspace.id, { style, notes: notes.trim() || undefined });
      setWorkspace(res.workspace);
      notify('Generated realistic Year-Ahead Plan from validated insights.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('plan', false);
    }
  }

  async function handleActionStatus(actionId, status) {
    try {
      const res = await api.updatePlan(workspace.id, { updateAction: { actionId, status } });
      setWorkspace(res.workspace);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleAddManual(e) {
    e.preventDefault();
    if (!addingThemeId || !manualTitle.trim()) return;
    try {
      const res = await api.updatePlan(workspace.id, {
        addAction: {
          themeId: addingThemeId,
          title: manualTitle.trim(),
          cadence: manualCadence.trim() || 'Monthly',
          effort: 'light',
          successSignal: 'Checked in consistently without adding stress',
        },
      });
      setWorkspace(res.workspace);
      setManualTitle('');
      setAddingThemeId(null);
      notify('Added custom action to plan.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="stack">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Stage 4 · Actionable Roadmap</p>
          <h1 className="section-title">Realistic Year-Ahead Plan</h1>
          <p className="section-lead">
            Translates your validated and reshaped insights into sustainable themes, small experiments, and Stop / Protect guardrails.
            Dismissed conclusions are automatically excluded.
          </p>
        </div>
        {workspace.plan && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setStage('story')}>
            <span>Craft Shareable Story</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {workspace.planStale && (
        <div className="banner" role="status">
          <span>Insights were revised since this plan was built. Regenerate to sync your latest conclusions.</span>
          <button type="button" className="btn btn-sm" onClick={handleGenerate} disabled={Boolean(loadingMap.plan)}>
            <RefreshCw size={13} aria-hidden="true" />
            <span>Sync Plan</span>
          </button>
        </div>
      )}

      {/* Generator Controls */}
      <div className="card stack">
        <div className="grid-2">
          <div className="field">
            <label htmlFor="plan-style">Planning style</label>
            <select id="plan-style" className="select" value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="balanced">Balanced — sustainable steady progress</option>
              <option value="lighter">Lighter — minimum-viable habits &amp; more rest</option>
              <option value="focused">Focused — fewer priorities, firmer boundaries</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="plan-notes">Optional constraint or preference</label>
            <input
              id="plan-notes"
              className="input"
              placeholder='e.g. "No weekend commitments; prioritize mornings"'
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!workspace.analysis || Boolean(loadingMap.plan)}
            onClick={handleGenerate}
          >
            {loadingMap.plan ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
            <span>{loadingMap.plan ? 'Building Plan…' : workspace.plan ? 'Regenerate Plan' : 'Generate Year-Ahead Plan'}</span>
          </button>
          {!workspace.analysis && (
            <button type="button" className="btn btn-sm" onClick={() => setStage('insights')}>
              Run Stage 2 Analysis First
            </button>
          )}
        </div>
      </div>

      {workspace.plan && (
        <div className="stack">
          <div className="card-muted row" style={{ alignItems: 'flex-start' }}>
            <Compass size={18} color="var(--forest)" aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <strong style={{ fontSize: '1.05rem' }}>{workspace.plan.planTitle}</strong>
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: '0.2rem' }}>
                {workspace.plan.realityCheck}
              </p>
            </div>
          </div>

          {/* Themes */}
          <div className="grid-2">
            {workspace.plan.themes.map((theme) => (
              <section key={theme.id} className="card stack">
                <div>
                  <div className="row-between">
                    <h2 style={{ fontSize: '1.15rem' }}>{theme.title}</h2>
                    {(theme.linkedInsightIds || []).map((id) => (
                      <span key={id} className="evidence-chip">
                        {id}
                      </span>
                    ))}
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: '0.25rem' }}>
                    {theme.intent}
                  </p>
                </div>

                <div className="stack-sm">
                  {theme.actions.map((act) => (
                    <div key={act.id} className="card-muted stack-sm">
                      <div className="row-between">
                        <strong style={{ fontSize: '0.92rem', textDecoration: act.status === 'deferred' ? 'line-through' : 'none' }}>
                          {act.status === 'done' && (
                            <CheckCircle2 size={14} color="var(--forest)" aria-hidden="true" style={{ marginRight: 5, verticalAlign: '-2px' }} />
                          )}
                          {act.title}
                        </strong>
                        <span className="badge badge-moderate" style={{ textTransform: 'capitalize' }}>
                          {act.effort} · {act.cadence}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{act.rationale}</p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--forest)' }}>
                        <strong>Success signal:</strong> {act.successSignal}
                      </p>
                      <div className="row">
                        <label htmlFor={`status-${act.id}`} className="sr-only">
                          Status for {act.title}
                        </label>
                        <select
                          id={`status-${act.id}`}
                          className="select"
                          style={{ width: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                          value={act.status}
                          onChange={(e) => handleActionStatus(act.id, e.target.value)}
                        >
                          <option value="planned">Planned</option>
                          <option value="active">Active</option>
                          <option value="done">Done</option>
                          <option value="deferred">Deferred</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                {addingThemeId === theme.id ? (
                  <form onSubmit={handleAddManual} className="stack-sm card-muted">
                    <label htmlFor={`manual-title-${theme.id}`} className="sr-only">
                      Action title
                    </label>
                    <input
                      id={`manual-title-${theme.id}`}
                      className="input"
                      placeholder="New realistic action..."
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      required
                    />
                    <div className="row">
                      <label htmlFor={`manual-cadence-${theme.id}`} className="sr-only">
                        Cadence
                      </label>
                      <input
                        id={`manual-cadence-${theme.id}`}
                        className="input"
                        style={{ maxWidth: 160 }}
                        placeholder="Cadence"
                        value={manualCadence}
                        onChange={(e) => setManualCadence(e.target.value)}
                      />
                      <button type="submit" className="btn btn-primary btn-sm">
                        Save
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setAddingThemeId(null)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAddingThemeId(theme.id)}>
                    <Plus size={14} aria-hidden="true" />
                    <span>Add Action</span>
                  </button>
                )}
              </section>
            ))}
          </div>

          {/* Guardrails */}
          {(workspace.plan.guardrails || []).length > 0 && (
            <section className="card stack">
              <div className="row">
                <Shield size={18} color="#9a520e" aria-hidden="true" />
                <h2 style={{ fontSize: '1.15rem' }}>Stop / Protect / Watch Guardrails</h2>
              </div>
              <div className="grid-3">
                {workspace.plan.guardrails.map((g) => (
                  <div key={g.id} className="card-muted stack-sm">
                    <span
                      className={`badge ${g.type === 'stop' ? 'badge-private' : g.type === 'protect' ? 'badge-strong' : 'badge-thin'}`}
                      style={{ alignSelf: 'flex-start', textTransform: 'uppercase' }}
                    >
                      {g.type}
                    </span>
                    <strong style={{ fontSize: '0.92rem' }}>{g.statement}</strong>
                    <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{g.reason}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
