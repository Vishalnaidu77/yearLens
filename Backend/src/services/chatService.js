import { randomUUID } from 'node:crypto';
import { runChatChain, streamChatChain } from '../ai/chains/chatChain.js';

/**
 * Handles grounded Q&A turns (non-streaming JSON) and persists conversation history.
 */
export async function askWorkspace({ store, workspace, question, focusInsightId, model }) {
  if (workspace.evidence.length === 0) {
    const err = new Error('Upload data or load a sample year before asking questions.');
    err.status = 400;
    throw err;
  }

  const userMsg = {
    id: `msg_${randomUUID().slice(0, 8)}`,
    role: 'user',
    content: question,
    focusInsightId: focusInsightId || null,
    createdAt: new Date().toISOString(),
  };

  const result = await runChatChain({
    question,
    evidence: workspace.evidence,
    insights: workspace.analysis?.insights || [],
    chatHistory: workspace.chatHistory,
    mode: workspace.mode,
    year: workspace.year,
    focusInsightId,
    model,
  });

  const assistantMsg = {
    id: `msg_${randomUUID().slice(0, 8)}`,
    role: 'assistant',
    content: result.answer,
    evidenceIds: result.evidenceIds,
    confidence: result.confidence,
    thinEvidenceNote: result.thinEvidenceNote,
    followUpSuggestions: result.followUpSuggestions,
    createdAt: new Date().toISOString(),
  };

  workspace.chatHistory.push(userMsg, assistantMsg);
  store.touch(workspace);
  return { userMessage: userMsg, assistantMessage: assistantMsg };
}

/**
 * Streams a grounded Q&A turn via callback tokens and stores the final reply.
 */
export async function streamAskWorkspace({ store, workspace, question, focusInsightId, onToken, model }) {
  if (workspace.evidence.length === 0) {
    const err = new Error('Upload data or load a sample year before asking questions.');
    err.status = 400;
    throw err;
  }

  const userMsg = {
    id: `msg_${randomUUID().slice(0, 8)}`,
    role: 'user',
    content: question,
    focusInsightId: focusInsightId || null,
    createdAt: new Date().toISOString(),
  };

  const result = await streamChatChain({
    question,
    evidence: workspace.evidence,
    insights: workspace.analysis?.insights || [],
    chatHistory: workspace.chatHistory,
    mode: workspace.mode,
    year: workspace.year,
    focusInsightId,
    onToken,
    model,
  });

  const assistantMsg = {
    id: `msg_${randomUUID().slice(0, 8)}`,
    role: 'assistant',
    content: result.answer,
    evidenceIds: result.evidenceIds,
    confidence: result.confidence,
    thinEvidenceNote: result.thinEvidenceNote,
    followUpSuggestions: result.followUpSuggestions,
    createdAt: new Date().toISOString(),
  };

  workspace.chatHistory.push(userMsg, assistantMsg);
  store.touch(workspace);
  return { userMessage: userMsg, assistantMessage: assistantMsg };
}
