import { useMemo, useRef, useState } from 'react';
import { ArrowDown, FilePlus2, Lock, Sparkles, Trash2, Unlock, Upload, Users, User } from 'lucide-react';
import { api } from '../../api/client.js';
import { YearLensArtwork } from '../../components/YearLensArtwork.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';

export function IngestView() {
  const { workspace, setWorkspace, withWorkspaceRecovery, setStage, loadingMap, setBusy, notify, openEvidence } = useWorkspace();
  const [dragOver, setDragOver] = useState(false);
  const [uploadPrivate, setUploadPrivate] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteType, setPasteType] = useState('journal');
  const [pasteContent, setPasteContent] = useState('');
  const [pastePrivate, setPastePrivate] = useState(false);
  const [termInput, setTermInput] = useState('');
  const [evidenceFilter, setEvidenceFilter] = useState('all');
  const fileInputRef = useRef(null);

  const visibleEvidence = useMemo(() => {
    const items = workspace?.evidence || [];
    if (evidenceFilter === 'private') return items.filter((e) => e.isPrivate);
    if (evidenceFilter === 'public') return items.filter((e) => !e.isPrivate);
    return items;
  }, [workspace?.evidence, evidenceFilter]);

  if (!workspace) {
    return (
      <div className="card">
        <p className="row">
          <span className="spinner" aria-hidden="true" />
          <span>Connecting to YearLens workspace…</span>
        </p>
      </div>
    );
  }

  async function handleSample(dataset) {
    setBusy('sample', true);
    try {
      const ws = await withWorkspaceRecovery((wsId) => api.loadSample(wsId, dataset));
      setWorkspace(ws);
      notify(`Loaded ${dataset === 'team' ? 'Team Product Squad' : 'Personal Solo Engineer'} sample year (${ws.stats.evidenceCount} entries).`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('sample', false);
    }
  }

  async function handleFiles(fileList) {
    const files = [...fileList].filter(Boolean);
    if (!files.length) return;
    setBusy('upload', true);
    try {
      const res = await withWorkspaceRecovery((wsId) => api.uploadFiles(wsId, files, uploadPrivate));
      setWorkspace(res.workspace);
      const totalAdded = res.ingested.reduce((acc, r) => acc + r.added, 0);
      const totalDupes = res.ingested.reduce((acc, r) => acc + r.duplicatesSkipped, 0);
      notify(`Added ${totalAdded} entries from ${files.length} file(s)${totalDupes ? ` (${totalDupes} duplicates skipped)` : ''}.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('upload', false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handlePaste(e) {
    e.preventDefault();
    if (!pasteContent.trim()) return;
    setBusy('paste', true);
    try {
      const res = await withWorkspaceRecovery((wsId) =>
        api.ingestPaste(wsId, {
          title: pasteTitle.trim() || 'Pasted Reflection Note',
          sourceType: pasteType,
          content: pasteContent.trim(),
          isPrivate: pastePrivate,
        })
      );
      setWorkspace(res.workspace);
      setPasteTitle('');
      setPasteContent('');
      setPastePrivate(false);
      notify(`Added ${res.ingested[0]?.added || 0} entries from pasted note.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('paste', false);
    }
  }

  async function handleTogglePrivacy(item) {
    try {
      const ws = await api.toggleEvidencePrivacy(workspace.id, item.id, !item.isPrivate);
      setWorkspace(ws);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleDeleteSource(sourceId, name) {
    try {
      const ws = await api.deleteSource(workspace.id, sourceId);
      setWorkspace(ws);
      notify(`Removed "${name}".`, 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleAddPrivacyTerm(e) {
    e.preventDefault();
    const cleaned = termInput.trim();
    if (cleaned.length < 2) return;
    const next = [...new Set([...(workspace.privacyTerms || []), cleaned])];
    try {
      const ws = await api.updatePrivacyTerms(workspace.id, next);
      setWorkspace(ws);
      setTermInput('');
      notify(`Added redacted term "${cleaned}".`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleRemoveTerm(term) {
    const next = (workspace.privacyTerms || []).filter((t) => t !== term);
    try {
      const ws = await api.updatePrivacyTerms(workspace.id, next);
      setWorkspace(ws);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleRunAnalysis() {
    setBusy('analyze', true);
    try {
      const res = await api.analyze(workspace.id, false);
      setWorkspace(res.workspace);
      setStage('insights');
      notify(res.cached ? 'Loaded cached analysis (evidence unchanged).' : 'Year analysis complete!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy('analyze', false);
    }
  }

  return (
    <div className="stack ingest-page">
      <section className="focus-hero" aria-labelledby="focus-title">
        <div className="focus-copy">
          <p className="focus-label">Year-in-review workspace</p>
          <h1 id="focus-title">Your year, in focus.</h1>
          <p>Bring your notes, calendars, and project logs together for an honest, evidence-backed reflection.</p>
          <a className="hero-link" href="#evidence-entry">
            Add evidence <ArrowDown size={15} aria-hidden="true" />
          </a>
        </div>
        <YearLensArtwork />
      </section>

      <div className="section-header">
        <div>
          <h2 className="section-title">Add your evidence</h2>
          <p className="section-lead">
            Upload files or paste notes. You can mark sensitive entries as private.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={workspace.stats.evidenceCount === 0 || Boolean(loadingMap.analyze)}
          onClick={handleRunAnalysis}
        >
          {loadingMap.analyze ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />}
          <span>{loadingMap.analyze ? 'Analyzing Year…' : 'Analyze My Year'}</span>
        </button>
      </div>

      {/* Upload & Paste */}
      <div className="grid-2 entry-grid" id="evidence-entry">
        <div className="card stack entry-card">
          <h2 style={{ fontSize: '1.1rem' }}>Upload Files</h2>
          <div
            className={`dropzone${dragOver ? ' drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            <Upload size={26} aria-hidden="true" color="var(--forest)" style={{ marginBottom: '0.45rem' }} />
            <p style={{ fontWeight: 600 }}>Drop .md, .txt, .csv, .ics, or .json files</p>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginBottom: '0.9rem' }}>
              Up to 10 files · 5 MB each · Parsed in memory only
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".md,.txt,.csv,.ics,.json"
              className="sr-only"
              id="file-upload-input"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={Boolean(loadingMap.upload)}
              onClick={() => fileInputRef.current?.click()}
            >
              {loadingMap.upload ? 'Parsing…' : 'Choose Files'}
            </button>
          </div>

          <label className="row" style={{ fontSize: '0.86rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={uploadPrivate}
              onChange={(e) => setUploadPrivate(e.target.checked)}
            />
            <span>Mark all uploaded items as Private (exclude from shareable story)</span>
          </label>
        </div>

        <form className="card stack entry-card" onSubmit={handlePaste}>
          <h2 style={{ fontSize: '1.1rem' }}>Paste Notes or Log Excerpt</h2>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="paste-title">Title</label>
              <input
                id="paste-title"
                className="input"
                placeholder="e.g. Q3 Retro Notes"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="paste-type">Format</label>
              <select id="paste-type" className="select" value={pasteType} onChange={(e) => setPasteType(e.target.value)}>
                <option value="journal">Journal / Notes</option>
                <option value="retro">Team Retrospective</option>
                <option value="csv">CSV Data</option>
                <option value="ics">Calendar (.ics)</option>
                <option value="json">Project Log (JSON)</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="paste-content">Content</label>
            <textarea
              id="paste-content"
              className="textarea"
              placeholder="Paste dated journal notes, CSV rows, or retro bullets..."
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              required
            />
          </div>
          <div className="row-between">
            <label className="row" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={pastePrivate}
                onChange={(e) => setPastePrivate(e.target.checked)}
              />
              <span>Private entry</span>
            </label>
            <button type="submit" className="btn btn-secondary btn-sm" disabled={Boolean(loadingMap.paste) || !pasteContent.trim()}>
              <FilePlus2 size={15} aria-hidden="true" />
              <span>Add to Workspace</span>
            </button>
          </div>
        </form>
      </div>

      <section className="sample-section stack-sm" aria-labelledby="sample-title">
        <h2 id="sample-title" className="subsection-title">Explore a sample year</h2>
        <div className="grid-2">
          <div className="card sample-card">
            <div className="sample-icon"><User size={19} aria-hidden="true" /></div>
            <div className="sample-copy">
              <h3>Personal sample</h3>
              <p>Journal, calendar, expenses and project logs</p>
            </div>
            <button type="button" className="btn btn-sm" disabled={Boolean(loadingMap.sample)} onClick={() => handleSample('personal')}>
              Load sample
            </button>
          </div>
          <div className="card sample-card">
            <div className="sample-icon team"><Users size={19} aria-hidden="true" /></div>
            <div className="sample-copy">
              <h3>Team sample</h3>
              <p>Sprint retros, meeting load and delivery logs</p>
            </div>
            <button type="button" className="btn btn-sm" disabled={Boolean(loadingMap.sample)} onClick={() => handleSample('team')}>
              Load sample
            </button>
          </div>
        </div>
      </section>

      {/* Redacted Privacy Terms */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <h2 style={{ fontSize: '1.05rem' }}>Custom Redacted Terms (Privacy Guardrail)</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Names, employers, medical terms, or amounts listed here are stripped before story generation and verified after.
            </p>
          </div>
        </div>
        <form onSubmit={handleAddPrivacyTerm} className="row">
          <label htmlFor="privacy-term-input" className="sr-only">
            Add redacted keyword
          </label>
          <input
            id="privacy-term-input"
            className="input"
            style={{ maxWidth: 280 }}
            placeholder="e.g. Dr. Patel, salary, PIP"
            value={termInput}
            onChange={(e) => setTermInput(e.target.value)}
          />
          <button type="submit" className="btn btn-sm">
            <Lock size={14} aria-hidden="true" />
            <span>Add Term</span>
          </button>
        </form>
        {(workspace.privacyTerms || []).length > 0 && (
          <div className="row" style={{ marginTop: '0.25rem' }}>
            {workspace.privacyTerms.map((term) => (
              <span key={term} className="badge badge-private">
                <span>{term}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTerm(term)}
                  aria-label={`Remove redacted term ${term}`}
                  style={{ background: 'transparent', border: 'none', color: 'inherit', padding: '0 2px', fontWeight: 700 }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Loaded Sources & Evidence Preview */}
      {workspace.sources.length > 0 && (
        <div className="card stack">
          <div className="row-between">
            <h2 style={{ fontSize: '1.1rem' }}>
              Loaded Sources ({workspace.stats.sourceCount}) · {workspace.stats.evidenceCount} Evidence Items ·{' '}
              <span style={{ color: 'var(--terracotta)' }}>{workspace.stats.privateCount} Private</span>
            </h2>
          </div>

          <div className="row">
            {workspace.sources.map((src) => (
              <div key={src.id} className="card-muted row" style={{ padding: '0.45rem 0.7rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{src.name}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  {src.itemCount} items{src.privateCount ? ` · ${src.privateCount} private` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteSource(src.id, src.name)}
                  aria-label={`Remove source ${src.name}`}
                  style={{ background: 'transparent', border: 'none', color: 'var(--terracotta)', padding: 2 }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="row-between" style={{ marginTop: '0.5rem' }}>
            <div className="row" role="group" aria-label="Filter evidence items">
              {['all', 'public', 'private'].map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={evidenceFilter === f}
                  className={`btn btn-sm${evidenceFilter === f ? ' btn-primary' : ''}`}
                  onClick={() => setEvidenceFilter(f)}
                >
                  {f === 'all' ? 'All Entries' : f === 'public' ? 'Shareable' : 'Private Only'}
                </button>
              ))}
            </div>
          </div>

          <div>
            {visibleEvidence.slice(0, 60).map((item) => (
              <div key={item.id} className={`evidence-row${item.isPrivate ? ' is-private' : ''}`}>
                <button
                  type="button"
                  className={`evidence-chip${item.isPrivate ? ' private' : ''}`}
                  onClick={() => openEvidence(item.id)}
                >
                  {item.id}
                </button>
                <div className="stack-sm">
                  <div className="row" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    <strong>{item.sourceName}</strong>
                    <span>· {item.date || item.month || 'Undated'}</span>
                    {item.isPrivate && (
                      <span className="badge badge-private">
                        <Lock size={11} aria-hidden="true" />
                        <span>Private</span>
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.9rem' }}>{item.text.slice(0, 240)}{item.text.length > 240 ? '…' : ''}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={item.isPrivate ? `Mark ${item.id} shareable` : `Mark ${item.id} private`}
                  onClick={() => handleTogglePrivacy(item)}
                >
                  {item.isPrivate ? <Unlock size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                  <span>{item.isPrivate ? 'Unmark' : 'Private'}</span>
                </button>
              </div>
            ))}
            {visibleEvidence.length > 60 && (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: '0.75rem' }}>
                Showing first 60 of {visibleEvidence.length} entries.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
