import { useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, EyeOff, MessageSquare, RefreshCw, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { api } from '../../api/client.js';
import { ConfidenceBadge } from '../../components/ConfidenceBadge.jsx';
import { EvidenceChip } from '../../components/EvidenceChip.jsx';
import { PulseChart } from '../../components/PulseChart.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';

const CATEGORY_META = {
  pattern: { label: 'Pattern', Icon: TrendingUp },
  turning_point: { label: 'Turning Point', Icon: Zap },
  blind_spot: { label: 'Blind Spot', Icon: EyeOff },
};

export function InsightsView() {
  const { workspace, setWorkspace, setStage, setChallengeTarget, askAboutInsight, loadingMap, setBusy, notify } = useWorkspace();
  const [filterCat, setFilterCat] = useState('all');

  const visibleInsights = useMemo(() => {
    const list = workspace?.analysis?.insights || [];
    return filterCat === 'all' ? list : list.filter((i) => i.category === filterCat);
  }, [workspace?.analysis?.insights, filterCat]);

  if (!workspace) return null;

  async function runAnalyze(force = false) {
    setBusy('analyze', true);
    try {
      const res = await api.analyze(workspace.id, force);
      setWorkspace(res.workspace);
      notify(res.cached ? 'Analysis is already up to date.' : 'Refreshed year insights!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('analyze', false);
    }
  }

  if (!workspace.analysis) {
    return (
      <div className="card stack" style={{ alignItems: 'flex-start' }}>
        <p className="section-eyebrow">Stage 2 · Insights</p>
        <h1 className="section-title">No Analysis Yet</h1>
        <p className="section-lead">
          {workspace.stats.evidenceCount > 0
            ? `You have ${workspace.stats.evidenceCount} entries ready. Run GenAI synthesis to uncover patterns, turning points, blind spots, and evidence gaps.`
            : 'Start by uploading your year’s notes or loading a one-click sample year in Stage 1.'}
        </p>
        <div className="row">
          {workspace.stats.evidenceCount > 0 ? (
            <button type="button" className="btn btn-primary" disabled={Boolean(loadingMap.analyze)} onClick={() => runAnalyze(false)}>
              {loadingMap.analyze ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
              <span>{loadingMap.analyze ? 'Synthesizing Insights…' : 'Analyze My Year'}</span>
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setStage('ingest')}>
              Go to Stage 1: Bring Your Year
            </button>
          )}
        </div>
      </div>
    );
  }

  const { analysis } = workspace;

  return (
    <div className="stack">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Stage 2 · Evidence-Backed Reflection</p>
          <h1 className="section-title">{analysis.headline}</h1>
          <p className="section-lead">{analysis.executiveSummary}</p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-sm" disabled={Boolean(loadingMap.analyze)} onClick={() => runAnalyze(true)}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Re-analyze</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setStage('plan')}>
            <span>Build Next-Year Plan</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {workspace.analysisStale && (
        <div className="banner" role="status">
          <span>Your evidence or privacy settings changed since the last analysis.</span>
          <button type="button" className="btn btn-sm" onClick={() => runAnalyze(true)}>
            Refresh Insights
          </button>
        </div>
      )}

      {/* Honesty Statement */}
      <div className="card-muted row" style={{ alignItems: 'flex-start' }}>
        <AlertCircle size={18} color="#9a520e" aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
        <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
          <strong>Honesty check:</strong> {analysis.honestyStatement}
          {analysis.droppedCitationsCount > 0 && ` (${analysis.droppedCitationsCount} unverified AI citation(s) were automatically stripped.)`}
        </p>
      </div>

      {/* Monthly Pulse SVG */}
      <section className="card stack-sm" aria-labelledby="pulse-heading">
        <div className="row-between">
          <h2 id="pulse-heading" style={{ fontSize: '1.15rem' }}>
            Monthly Energy Pulse ({analysis.year})
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Select any bar to inspect details &amp; sources</span>
        </div>
        <PulseChart monthlyPulse={analysis.monthlyPulse} />
      </section>

      {/* Filter & Insight Cards */}
      <section className="stack" aria-labelledby="insights-list-heading">
        <div className="row-between">
          <h2 id="insights-list-heading" style={{ fontSize: '1.2rem' }}>
            Key Insights ({visibleInsights.length})
          </h2>
          <div className="row" role="group" aria-label="Filter insights by category">
            {[
              { id: 'all', label: 'All' },
              { id: 'pattern', label: 'Patterns' },
              { id: 'turning_point', label: 'Turning Points' },
              { id: 'blind_spot', label: 'Blind Spots' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filterCat === tab.id}
                className={`btn btn-sm${filterCat === tab.id ? ' btn-primary' : ''}`}
                onClick={() => setFilterCat(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          {visibleInsights.map((ins) => {
            const meta = CATEGORY_META[ins.category] || CATEGORY_META.pattern;
            const Icon = meta.Icon;
            return (
              <article
                key={ins.id}
                className={`card insight-card cat-${ins.category} status-${ins.status}`}
              >
                <div className="row-between">
                  <div className="row">
                    <span className={`badge badge-${ins.category}`}>
                      <Icon size={12} aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                    <ConfidenceBadge level={ins.confidence} />
                    {ins.status !== 'active' && (
                      <span className="badge badge-thin" style={{ textTransform: 'capitalize' }}>
                        {ins.status}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{ins.timeframe}</span>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.08rem', marginBottom: '0.35rem' }}>{ins.title}</h3>
                  <p style={{ fontSize: '0.93rem' }}>{ins.claim}</p>
                </div>

                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  <strong>Why it matters:</strong> {ins.whyItMatters}
                </p>

                <div className="honesty-note">
                  <strong>Evidence honesty:</strong> {ins.honestyNote}
                </div>

                <div className="row">
                  {(ins.evidenceIds || []).length > 0 ? (
                    ins.evidenceIds.map((evId) => <EvidenceChip key={evId} id={evId} />)
                  ) : (
                    <span style={{ fontSize: '0.8rem', color: 'var(--ochre)' }}>No verified citations</span>
                  )}
                </div>

                <div className="row" style={{ marginTop: 'auto', paddingTop: '0.35rem' }}>
                  <button type="button" className="btn btn-sm" onClick={() => setChallengeTarget(ins)}>
                    <RefreshCw size={13} aria-hidden="true" />
                    <span>Challenge This</span>
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => askAboutInsight(ins)}>
                    <MessageSquare size={13} aria-hidden="true" />
                    <span>Ask Follow-up</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Where Evidence Is Thin */}
      {(analysis.evidenceGaps || []).length > 0 && (
        <section className="card stack" aria-labelledby="gaps-heading">
          <h2 id="gaps-heading" style={{ fontSize: '1.15rem', color: 'var(--ochre)' }}>
            Where the Evidence Is Thin
          </h2>
          <div className="grid-2">
            {analysis.evidenceGaps.map((gap, idx) => (
              <div key={`${gap.area}-${idx}`} className="card-muted stack-sm">
                <strong>{gap.area}</strong>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{gap.explanation}</p>
                {gap.suggestedInput && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--forest)' }}>
                    <strong>To sharpen this:</strong> {gap.suggestedInput}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
