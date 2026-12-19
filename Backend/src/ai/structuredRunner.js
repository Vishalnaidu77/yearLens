import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { withRetry } from './openRouterClient.js';

/**
 * Extracts raw text from a LangChain AIMessage / string / chunk content.
 */
export function extractMessageText(result) {
  if (typeof result === 'string') return result;
  if (!result) return '';
  if (typeof result.content === 'string') return result.content;
  if (Array.isArray(result.content)) {
    return result.content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('');
  }
  return String(result.content ?? '');
}

/**
 * Robustly extracts a JSON object from model text (handles markdown code fences or prose wrapping).
 */
export function parseJsonLoosely(text) {
  const cleaned = String(text || '').trim();
  // Direct parse
  try {
    return JSON.parse(cleaned);
  } catch {
    // Strip markdown code fences
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // continue
      }
    }
    // Extract outermost {...}
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Model response did not contain valid JSON.');
  }
}

/**
 * Runs a LangChain prompt with strict Zod structured output validation.
 * Strategy:
 *   1. Try model.withStructuredOutput(schema)
 *   2. Fall back to plain invoke + loose JSON extraction + Zod parse (works across all OpenRouter models)
 *   3. Perform one targeted JSON repair attempt if parsing/validation fails
 */
export async function invokeStructured({ model, messages, schema, schemaHint, retries = 2 }) {
  // Attempt 1: Native LangChain structured output (when supported by the model)
  if (typeof model?.withStructuredOutput === 'function') {
    try {
      const structuredModel = model.withStructuredOutput(schema, { name: 'structured_response' });
      const raw = await withRetry(() => structuredModel.invoke(messages), { retries: 1 });
      const checked = schema.safeParse(raw);
      if (checked.success) return checked.data;
    } catch {
      // Fall through cleanly to Json extraction mode for broad OpenRouter model compatibility
    }
  }

  // Attempt 2: Plain invocation requesting strict JSON + loose extraction
  const jsonMessages = [
    ...messages,
    new HumanMessage(
      `Return ONLY a single valid JSON object matching this schema (no markdown fences, no commentary):\n${schemaHint}`
    ),
  ];

  const firstRaw = await withRetry(() => model.invoke(jsonMessages), { retries });
  const firstText = extractMessageText(firstRaw);

  try {
    const parsed = parseJsonLoosely(firstText);
    const checked = schema.safeParse(parsed);
    if (checked.success) return checked.data;

    // Attempt 3: Single repair turn with exact Zod validation feedback
    const issues = checked.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    const repairMessages = [
      new SystemMessage('You fix malformed JSON objects so they strictly match the requested schema. Return ONLY valid JSON.'),
      new HumanMessage(`Fix these validation issues: ${issues}\n\nRequired schema:\n${schemaHint}\n\nPrevious JSON:\n${firstText.slice(0, 8000)}`),
    ];
    const repairedRaw = await withRetry(() => model.invoke(repairMessages), { retries: 1 });
    const repairedParsed = parseJsonLoosely(extractMessageText(repairedRaw));
    return schema.parse(repairedParsed);
  } catch (err) {
    const repairMessages = [
      new SystemMessage('Convert the draft output below into a single strictly valid JSON object. Return ONLY JSON.'),
      new HumanMessage(`Required schema:\n${schemaHint}\n\nDraft output:\n${firstText.slice(0, 8000)}\n\nError: ${err.message}`),
    ];
    const repairedRaw = await withRetry(() => model.invoke(repairMessages), { retries: 1 });
    const repairedParsed = parseJsonLoosely(extractMessageText(repairedRaw));
    return schema.parse(repairedParsed);
  }
}
