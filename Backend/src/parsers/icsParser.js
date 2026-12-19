import { detectPrivateMarker, normalizeText } from '../utils/textUtils.js';

/**
 * Unfolds RFC 5545 folded lines (lines beginning with space or tab continue the previous line).
 */
function unfoldIcs(raw) {
  return normalizeText(raw).replace(/\n[ \t]/g, '');
}

/**
 * Parses iCalendar date/datetime strings like 20250314T093000Z or 20250314.
 */
function parseIcsDate(val) {
  if (!val) return null;
  const cleaned = val.trim();
  const match = cleaned.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!match) return null;
  const [, yyyy, mm, dd, hh = '00', min = '00', ss = '00', z = ''] = match;
  const iso = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${z || 'Z'}`;
  const ts = Date.parse(iso);
  return {
    date: `${yyyy}-${mm}-${dd}`,
    month: `${yyyy}-${mm}`,
    timeMs: Number.isFinite(ts) ? ts : null,
    isAllDay: !match[4],
  };
}

function unescapeIcsValue(val = '') {
  return String(val)
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

/**
 * Parses iCalendar (.ics) exports into compact event evidence records and a monthly load summary.
 */
export function parseIcsContent(rawContent, { sourceName, sourceType = 'ics', isPrivate = false }) {
  const unfolded = unfoldIcs(rawContent);
  const blocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/gi) || [];
  if (blocks.length === 0) return [];

  const events = [];
  const monthlyStats = new Map();

  for (const block of blocks.slice(0, 300)) {
    const lines = block.split('\n');
    let summary = '';
    let description = '';
    let dtStart = null;
    let dtEnd = null;
    let attendeeCount = 0;
    let categories = '';
    let iclass = '';

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const rawKey = line.slice(0, colonIdx).toUpperCase();
      const baseKey = rawKey.split(';')[0];
      const value = line.slice(colonIdx + 1);

      if (baseKey === 'SUMMARY') summary = unescapeIcsValue(value);
      else if (baseKey === 'DESCRIPTION') description = unescapeIcsValue(value);
      else if (baseKey === 'DTSTART') dtStart = parseIcsDate(value);
      else if (baseKey === 'DTEND') dtEnd = parseIcsDate(value);
      else if (baseKey === 'ATTENDEE') attendeeCount += 1;
      else if (baseKey === 'CATEGORIES') categories = unescapeIcsValue(value);
      else if (baseKey === 'CLASS') iclass = value.trim().toUpperCase();
    }

    if (!summary && !description) continue;

    let durationLabel = '';
    let durationHours = 0;
    if (dtStart && dtEnd && !dtStart.isAllDay && dtStart.timeMs && dtEnd.timeMs && dtEnd.timeMs > dtStart.timeMs) {
      durationHours = (dtEnd.timeMs - dtStart.timeMs) / 3_600_000;
      durationLabel = `${Math.round(durationHours * 10) / 10}h`;
    } else if (dtStart?.isAllDay) {
      durationLabel = 'all-day';
    }

    const eventPrivate =
      Boolean(isPrivate) ||
      iclass === 'PRIVATE' ||
      iclass === 'CONFIDENTIAL' ||
      detectPrivateMarker(`${summary} ${description}`);

    const details = [
      summary || 'Calendar event',
      durationLabel ? `(${durationLabel})` : '',
      attendeeCount > 0 ? `${attendeeCount} attendees` : '',
      categories ? `[${categories}]` : '',
      description ? `— ${description.slice(0, 220)}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (!eventPrivate && dtStart?.month) {
      const m = monthlyStats.get(dtStart.month) || { events: 0, hours: 0 };
      m.events += 1;
      m.hours += durationHours;
      monthlyStats.set(dtStart.month, m);
    }

    events.push({
      sourceName,
      sourceType,
      date: dtStart?.date || null,
      month: dtStart?.month || null,
      text: details.slice(0, 500),
      tags: ['calendar', ...(categories ? categories.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean) : [])].slice(0, 5),
      isPrivate: eventPrivate,
    });
  }

  if (monthlyStats.size > 0) {
    const summaryLine = [...monthlyStats.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, s]) => `${month}: ${s.events} events (${Math.round(s.hours * 10) / 10}h scheduled)`)
      .join('; ');

    events.unshift({
      sourceName: `${sourceName} (Load Summary)`,
      sourceType,
      date: null,
      month: null,
      text: `Monthly calendar load (non-private events): ${summaryLine}`,
      tags: ['calendar', 'rollup'],
      isPrivate: false,
    });
  }

  return events;
}
