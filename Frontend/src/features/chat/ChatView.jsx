import { useEffect, useRef, useState } from 'react';
import { History, Send, X } from 'lucide-react';
import { api } from '../../api/client.js';
import { ConfidenceBadge } from '../../components/ConfidenceBadge.jsx';
import { EvidenceChip } from '../../components/EvidenceChip.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';

export function ChatView() {
  const {
    workspace,
    setWorkspace,
    focusInsightForChat,
    setFocusInsightForChat,
    notify,
    setStage,
  } = useWorkspace();

  const [question, setQuestion] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamDraft, setStreamDraft] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [workspace?.chatHistory?.length, streamDraft]);

  if (!workspace) return null;

  const suggestions =
    workspace.analysis?.suggestedQuestions?.length
      ? workspace.analysis.suggestedQuestions
      : [
          'Which months drained me most, and why?',
          'What turning point shifted the tone of my year?',
          'Where is the evidence thinnest in my notes?',
        ];

  async function sendQuestion(textToAsk) {
    const q = (textToAsk ?? question).trim();
    if (!q || streaming) return;
    setQuestion('');
    setStreaming(true);
    setStreamDraft('');

    try {
      let receivedAny = false;
      await api.streamChat(
        workspace.id,
        { question: q, focusInsightId: focusInsightForChat?.id },
        {
          onToken: (tok) => {
            receivedAny = true;
            setStreamDraft((prev) => prev + tok);
          },
          onDone: (payload) => {
            setStreamDraft('');
            if (payload?.workspace) setWorkspace(payload.workspace);
          },
          onError: (err) => {
            notify(err.message, 'error');
          },
        }
      );

      // Fallback sync if SSE ended without emitting done
      if (!receivedAny) {
        const refreshed = await api.getWorkspace(workspace.id);
        setWorkspace(refreshed);
      }
    } catch (err) {
      // Fallback gracefully to non-streaming JSON Q&A if streaming fails
      try {
        const res = await api.askChat(workspace.id, {
          question: q,
          focusInsightId: focusInsightForChat?.id,
        });
        setWorkspace(res.workspace);
      } catch (fallbackErr) {
        notify(fallbackErr.message || err.message, 'error');
      }
      setStreamDraft('');
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="stack">
      <div className="section-header">
        <div>
          <p className="section-eyebrow">Stage 3 · Open Q&amp;A &amp; Revisions</p>
          <h1 className="section-title">Ask &amp; Challenge Your Year</h1>
          <p className="section-lead">
            Ask anything — energy drains, hidden habits, spending correlations, or missing context.
            Every answer cites exact source excerpts, and reshaped insights appear in the Revision Log.
          </p>
        </div>
      </div>

      {workspace.stats.evidenceCount === 0 ? (
        <div className="card stack" style={{ alignItems: 'flex-start' }}>
          <p>Add notes or load a sample year in Stage 1 to start asking questions.</p>
          <button type="button" className="btn btn-primary" onClick={() => setStage('ingest')}>
            Go to Bring Your Year
          </button>
        </div>
      ) : (
        <div className="chat-shell">
          <div className="card stack">
            <div className="row" role="group" aria-label="Suggested questions">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="btn btn-sm"
                  disabled={streaming}
                  onClick={() => sendQuestion(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            {focusInsightForChat && (
              <div className="banner" style={{ marginBottom: 0 }}>
                <span>
                  Following up on <strong>{focusInsightForChat.title}</strong> ({focusInsightForChat.id})
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setFocusInsightForChat(null)}
                  aria-label="Clear focused insight"
                >
                  <X size={13} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            )}

            <div className="chat-messages" aria-live="polite" aria-label="Conversation history">
              {workspace.chatHistory.length === 0 && !streamDraft && (
                <div className="card-muted">
                  <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
                    Pick a suggested prompt above or type your own question below to interrogate your evidence.
                  </p>
                </div>
              )}

              {workspace.chatHistory.map((msg) => (
                <div key={msg.id} className={`chat-bubble ${msg.role} stack-sm`}>
                  <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.94rem' }}>{msg.content}</p>
                  {msg.role === 'assistant' && (
                    <div className="stack-sm">
                      <div className="row">
                        <ConfidenceBadge level={msg.confidence} />
                        {(msg.evidenceIds || []).map((id) => (
                          <EvidenceChip key={id} id={id} />
                        ))}
                      </div>
                      {msg.thinEvidenceNote && (
                        <p style={{ fontSize: '0.8rem', color: 'var(--ochre)' }}>{msg.thinEvidenceNote}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {streaming && (
                <div className="chat-bubble assistant stack-sm">
                  <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.94rem' }}>
                    {streamDraft || 'Reading your evidence…'}
                  </p>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }} className="row">
                    <span className="spinner" aria-hidden="true" />
                    <span>Streaming grounded answer…</span>
                  </span>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion();
              }}
            >
              <label htmlFor="chat-input" className="sr-only">
                Ask a question about your year
              </label>
              <input
                id="chat-input"
                className="input"
                style={{ flex: 1 }}
                placeholder='Ask e.g. "Which months drained me most, and why?"'
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={streaming}
              />
              <button type="submit" className="btn btn-primary" disabled={streaming || !question.trim()}>
                <Send size={15} aria-hidden="true" />
                <span>Ask</span>
              </button>
            </form>
          </div>

          {/* Revision Log */}
          <aside className="card stack" aria-labelledby="revision-log-heading">
            <div className="row">
              <History size={18} color="var(--forest)" aria-hidden="true" />
              <h2 id="revision-log-heading" style={{ fontSize: '1.08rem' }}>
                Revision Log ({workspace.revisions.length})
              </h2>
            </div>

            {workspace.revisions.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                When you click <strong>Challenge This</strong> on an insight in Stage 2, the original conclusion,
                your context, and the reshaped outcome are logged here — keeping your plan and story honest.
              </p>
            ) : (
              <div className="stack">
                {workspace.revisions.map((rev) => (
                  <div key={rev.id} className="card-muted stack-sm">
                    <div className="row-between">
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                        {rev.insightId}
                      </span>
                      <span className="badge badge-thin" style={{ textTransform: 'capitalize' }}>
                        {rev.updatedStatus}
                      </span>
                    </div>
                    <strong style={{ fontSize: '0.9rem' }}>{rev.updatedTitle}</strong>
                    <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                      <strong>Your pushback:</strong> “{rev.userChallenge}”
                    </p>
                    <p style={{ fontSize: '0.82rem' }}>
                      <strong>What changed:</strong> {rev.whatChanged}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
