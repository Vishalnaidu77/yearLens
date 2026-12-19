import { ChatAnswerSchema } from '../../schemas/aiOutputs.js';
import { filterValidCitations } from '../citationValidator.js';
import { selectRelevantEvidence, serializeEvidenceCompact } from '../contextBudget.js';
import { createOpenRouterModel } from '../openRouterClient.js';
import { CHAT_PROMPT, SCHEMA_HINTS } from '../prompts.js';
import { extractMessageText, invokeStructured } from '../structuredRunner.js';

function formatInsightsBrief(insights = []) {
  if (!insights.length) return 'No insights generated yet.';
  return insights
    .map((ins) => `[${ins.id}|${ins.category}|${ins.status}|${ins.confidence}] ${ins.title}: ${ins.claim}`)
    .join('\n');
}

function formatHistoryBrief(chatHistory = []) {
  const recent = chatHistory.slice(-6);
  if (!recent.length) return 'No prior messages.';
  return recent.map((m) => `${m.role.toUpperCase()}: ${String(m.content).slice(0, 350)}`).join('\n');
}

/**
 * Extracts bracketed [ev_XXX] citations mentioned inline inside a streamed answer.
 */
function extractInlineCitations(text = '', evidence = []) {
  const matches = String(text).match(/ev_\d{3,}/g) || [];
  return filterValidCitations(matches, evidence);
}

/**
 * Non-streaming structured Q&A chain returning cited answer + confidence + follow-up prompts.
 */
export async function runChatChain({
  question,
  evidence,
  insights = [],
  chatHistory = [],
  mode = 'personal',
  year = 2025,
  focusInsightId,
  model: injectedModel,
}) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.3, maxTokens: 1600 });
  const focused = focusInsightId ? insights.find((i) => i.id === focusInsightId) : null;
  const queryText = focused ? `${question} ${focused.title} ${focused.claim}` : question;
  const relevant = selectRelevantEvidence(queryText, evidence, 45);

  const messages = await CHAT_PROMPT.formatMessages({
    mode,
    year: String(year),
    insightsBlock: formatInsightsBrief(insights),
    historyBlock: formatHistoryBrief(chatHistory),
    question: focused ? `(About insight ${focused.id}: "${focused.title}") ${question}` : question,
    evidenceBlock: serializeEvidenceCompact(relevant),
  });

  const output = await invokeStructured({
    model,
    messages,
    schema: ChatAnswerSchema,
    schemaHint: SCHEMA_HINTS.chat,
  });

  const validCitations = filterValidCitations(
    [...(output.evidenceIds || []), ...extractInlineCitations(output.answer, evidence)],
    evidence
  );

  return {
    answer: output.answer,
    evidenceIds: validCitations,
    confidence: validCitations.length === 0 && output.confidence === 'strong' ? 'moderate' : output.confidence,
    thinEvidenceNote: output.thinEvidenceNote || '',
    followUpSuggestions: output.followUpSuggestions || [],
  };
}

/**
 * True streaming Q&A chain via LangChain model.stream() for SSE responses.
 */
export async function streamChatChain({
  question,
  evidence,
  insights = [],
  chatHistory = [],
  mode = 'personal',
  year = 2025,
  focusInsightId,
  onToken,
  model: injectedModel,
}) {
  const model = injectedModel || createOpenRouterModel({ temperature: 0.3, maxTokens: 1600, streaming: true });
  const focused = focusInsightId ? insights.find((i) => i.id === focusInsightId) : null;
  const queryText = focused ? `${question} ${focused.title} ${focused.claim}` : question;
  const relevant = selectRelevantEvidence(queryText, evidence, 45);

  const messages = await CHAT_PROMPT.formatMessages({
    mode,
    year: String(year),
    insightsBlock: formatInsightsBrief(insights),
    historyBlock: formatHistoryBrief(chatHistory),
    question: focused ? `(About insight ${focused.id}: "${focused.title}") ${question}` : question,
    evidenceBlock: serializeEvidenceCompact(relevant),
  });

  const stream = await model.stream(messages);
  let fullText = '';
  for await (const chunk of stream) {
    const token = extractMessageText(chunk);
    if (token) {
      fullText += token;
      if (typeof onToken === 'function') onToken(token);
    }
  }

  const evidenceIds = extractInlineCitations(fullText, evidence);
  return {
    answer: fullText.trim(),
    evidenceIds,
    confidence: evidenceIds.length >= 2 ? 'strong' : evidenceIds.length === 1 ? 'moderate' : 'thin',
    thinEvidenceNote:
      evidenceIds.length === 0 ? 'No specific source excerpts were cited for this reply; verify against your logs.' : '',
    followUpSuggestions: [],
  };
}
