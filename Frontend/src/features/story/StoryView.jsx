import { useState } from 'react';
import { Copy, Download, Eye, EyeOff, Printer, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../../api/client.js';
import { PrivacyBadge } from '../../components/PrivacyBadge.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';

export function StoryView() {
  const { workspace, setWorkspace, loadingMap, setBusy, notify, setStage } = useWorkspace();
  const [tone, setTone] = useState('personal');
  const [customTitle, setCustomTitle] = useState('');
  const [showAudit, setShowAudit] = useState(false);

  if (!workspace) return null;

  async function handleGenerate() {
    setBusy('story', true);
    try {
      const res = await api.generateStory(workspace.id, {
        tone,
        includeTitle: customTitle.trim() || undefined,
      });
      setWorkspace(res.workspace);
      notify(
        res.verification?.verified
          ? 'Privacy-verified shareable story ready!'
          : 'Story generated — review privacy alert before exporting.',
        res.verification?.verified ? 'success' : 'error'
      );
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('story', false);
    }
  }

  async function handleCopyMarkdown() {
    if (!workspace.story) return;
    if (workspace.storyVerification && !workspace.storyVerification.verified) {
      notify('Copy blocked until privacy check passes.', 'error');
      return;
    }
    try {
      const { text } = await api.fetchStoryExport(workspace.id, 'md');
      await navigator.clipboard.writeText(text);
      notify('Markdown story copied to clipboard!', 'success');
    } catch {
      notify('Could not copy automatically. Use the Download Markdown button.', 'error');
    }
  }

  async function handleDownload(format) {
    if (!workspace.story || exportBlocked) return;
    try {
      const { blob, filename } = await api.fetchStoryExport(workspace.id, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(err.message || 'Export failed.', 'error');
    }
  }

  const verification = workspace.storyVerification;
  const exportBlocked = Boolean(verification && !verification.verified);

  return (
    <div className="stack">
      <div className="section-header no-print">
        <div>
          <p className="section-eyebrow">Stage 5 · Dual-Layer Privacy Export</p>
          <h1 className="section-title">Shareable Year-in-Review Story</h1>
          <p className="section-lead">
            Private entries and redacted terms are removed <strong>before</strong> generation and scanned again <strong>after</strong> generation.
            Exports stay blocked if any sensitive content leaks through.
          </p>
        </div>
        {verification && <PrivacyBadge verification={verification} />}
      </div>

      {workspace.storyStale && (
        <div className="banner no-print" role="status">
          <span>Evidence, privacy rules, or insights changed since this story was generated.</span>
          <button type="button" className="btn btn-sm" onClick={handleGenerate} disabled={Boolean(loadingMap.story)}>
            <RefreshCw size={13} aria-hidden="true" />
            <span>Regenerate Story</span>
          </button>
        </div>
      )}

      {/* Generator controls */}
      <div className="card stack no-print">
        <div className="grid-2">
          <div className="field">
            <label htmlFor="story-tone">Audience tone</label>
            <select id="story-tone" className="select" value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="personal">Personal Reflection — warm, honest letter</option>
              <option value="team">Team Retrospective — collaborative recap</option>
              <option value="public">Public Summary — blog / LinkedIn ready</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="story-title-input">Optional custom title</label>
            <input
              id="story-title-input"
              className="input"
              placeholder='e.g. "2025: Choosing Margin Over Noise"'
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>
        </div>
        <div className="row-between">
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={workspace.stats.evidenceCount === 0 || Boolean(loadingMap.story)}
              onClick={handleGenerate}
            >
              {loadingMap.story ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
              <span>{loadingMap.story ? 'Writing & Verifying…' : workspace.story ? 'Regenerate Story' : 'Generate Shareable Story'}</span>
            </button>
            {workspace.stats.evidenceCount === 0 && (
              <button type="button" className="btn btn-sm" onClick={() => setStage('ingest')}>
                Add Evidence First
              </button>
            )}
          </div>

          <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Will exclude <strong>{workspace.stats.privateCount}</strong> private item(s) &amp;{' '}
            <strong>{(workspace.privacyTerms || []).length}</strong> redacted term(s)
          </span>
        </div>
      </div>

      {/* Export Bar + Privacy Audit */}
      {workspace.story && (
        <>
          <div className="row-between no-print">
            <div className="row">
              <button type="button" className="btn btn-sm" onClick={handleCopyMarkdown} disabled={exportBlocked}>
                <Copy size={14} aria-hidden="true" />
                <span>Copy Markdown</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleDownload('md')} disabled={exportBlocked}>
                <Download size={14} aria-hidden="true" />
                <span>Download .md</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => handleDownload('html')} disabled={exportBlocked}>
                <Download size={14} aria-hidden="true" />
                <span>Download Safe HTML</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => window.print()} disabled={exportBlocked}>
                <Printer size={14} aria-hidden="true" />
                <span>Print / PDF</span>
              </button>
            </div>

            {verification?.audit && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={showAudit}
                aria-controls="owner-privacy-audit"
                onClick={() => setShowAudit((v) => !v)}
              >
                {showAudit ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                <span>{showAudit ? 'Hide Privacy Audit' : 'Owner Privacy Audit'}</span>
              </button>
            )}
          </div>

          {exportBlocked && (
            <div className="banner error no-print" role="alert">
              <div>
                <strong>Export blocked for safety:</strong>
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                  {verification.findings.map((f, i) => (
                    <li key={i}>{f.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {showAudit && verification?.audit && (
            <aside id="owner-privacy-audit" className="card-muted stack-sm no-print" aria-label="Owner-only privacy audit">
              <strong>Owner-Only Privacy Audit (never included in exported story)</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                Excluded {verification.audit.excludedEvidence.length} private excerpt(s),{' '}
                {verification.audit.excludedInsights.length} insight(s), and{' '}
                {verification.termRedactionsApplied || 0} inline term redaction(s).
              </p>
              {verification.audit.excludedEvidence.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.82rem', color: 'var(--terracotta)' }}>
                  {verification.audit.excludedEvidence.map((item) => (
                    <li key={item.id}>
                      <code>{item.id}</code> ({item.sourceName}, {item.date}) — excluded
                    </li>
                  ))}
                </ul>
              )}
              {verification.audit.redactedTerms.length > 0 && (
                <div className="row">
                  {verification.audit.redactedTerms.map((t) => (
                    <span key={t} className="badge badge-private">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </aside>
          )}

          {/* Editorial Story Preview */}
          <article className="story-paper">
            <p className="section-eyebrow">YearLens · {workspace.story.tone} Edition</p>
            <h2>{workspace.story.title}</h2>
            <p style={{ color: 'var(--ink-secondary)', fontStyle: 'italic', fontSize: '1.08rem', marginBottom: '1.5rem' }}>
              {workspace.story.subtitle}
            </p>
            <p style={{ fontSize: '1.02rem' }}>{workspace.story.opening}</p>

            {(workspace.story.sections || []).map((sec, idx) => (
              <section key={idx}>
                <h3>{sec.heading}</h3>
                {sec.highlightStat && <p className="story-stat">{sec.highlightStat}</p>}
                <p>{sec.body}</p>
              </section>
            ))}

            {(workspace.story.memorableMoments || []).length > 0 && (
              <section>
                <h3>Memorable Moments</h3>
                <ul style={{ paddingLeft: '1.25rem', margin: 0 }}>
                  {workspace.story.memorableMoments.map((m, idx) => (
                    <li key={idx} style={{ marginBottom: '0.45rem' }}>
                      {m}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h3>Looking Ahead</h3>
              <p>{workspace.story.lookingAhead}</p>
            </section>

            <p
              style={{
                borderTop: '1px solid var(--border-subtle)',
                marginTop: '2rem',
                paddingTop: '1.1rem',
                fontStyle: 'italic',
                color: 'var(--ink-secondary)',
              }}
            >
              {workspace.story.closingLine}
            </p>
          </article>
        </>
      )}
    </div>
  );
}
