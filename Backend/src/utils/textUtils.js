const MONTH_MAP = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Removes UTF-8 BOM and normalizes line endings.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeText(raw = '') {
  return String(raw).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * Extracts a YYYY-MM-DD date or YYYY-MM month hint from text.
 * @param {string} text
 * @param {number} [defaultYear]
 * @returns {{ date: string|null, month: string|null }}
 */
export function extractDateHint(text, defaultYear = new Date().getFullYear()) {
  if (!text) return { date: null, month: null };
  const s = String(text);

  // ISO date: 2025-03-14 or 2025/03/14
  const iso = s.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (iso) {
    const mm = iso[2].padStart(2, '0');
    const dd = iso[3].padStart(2, '0');
    return { date: `${iso[1]}-${mm}-${dd}`, month: `${iso[1]}-${mm}` };
  }

  // Year-month: 2025-03
  const ym = s.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])\b/);
  if (ym) {
    const mm = ym[2].padStart(2, '0');
    return { date: null, month: `${ym[1]}-${mm}` };
  }

  // Named month with optional day & year: "March 14, 2025" or "Mar 2025" or "## March"
  const named = s.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?:\s+(\d{1,2})(?:st|nd|rd|th)?)?(?:[,\s]+(20\d{2}))?/i
  );
  if (named) {
    const mm = MONTH_MAP[named[1].toLowerCase()];
    const yyyy = named[3] || String(defaultYear);
    if (named[2] && Number(named[2]) >= 1 && Number(named[2]) <= 31) {
      return { date: `${yyyy}-${mm}-${named[2].padStart(2, '0')}`, month: `${yyyy}-${mm}` };
    }
    return { date: null, month: `${yyyy}-${mm}` };
  }

  return { date: null, month: null };
}

/**
 * Formats YYYY-MM to short label like "Mar".
 * @param {string} monthKey
 * @returns {string}
 */
export function monthLabel(monthKey) {
  const match = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return String(monthKey || 'Unknown');
  const idx = Number(match[2]) - 1;
  return MONTH_LABELS[idx] || monthKey;
}

/**
 * Neutralizes spreadsheet formula injection characters for CSV exports.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Escapes HTML special characters for safe standalone HTML export.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Checks whether a text snippet looks explicitly tagged private by the user.
 * @param {string} text
 * @returns {boolean}
 */
export function detectPrivateMarker(text) {
  return /(\[private\]|#private|\bprivate:|\bconfidential:|\bdo not share\b)/i.test(String(text || ''));
}
