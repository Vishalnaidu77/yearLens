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
 * Infers whether numeric slash/dash/dot dates in a column follow MDY (1/17/2025)
 * or DMY (17/1/2025) ordering. Defaults to 'mdy' when ambiguous.
 * @param {string[]} values
 * @returns {'mdy'|'dmy'}
 */
export function inferDateOrder(values = []) {
  let mdyHits = 0;
  let dmyHits = 0;
  for (const val of values) {
    const match = String(val || '').match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](20\d{2}|\d{2})\b/);
    if (!match) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    if (first > 12 && second >= 1 && second <= 12) dmyHits += 1;
    else if (second > 12 && first >= 1 && first <= 12) mdyHits += 1;
  }
  return dmyHits > mdyHits ? 'dmy' : 'mdy';
}

/**
 * Extracts a YYYY-MM-DD date or YYYY-MM month hint from text.
 * Supports ISO (2025-03-14), MDY/DMY numeric (1/8/2025, 17/01/2025, 01-08-25),
 * year-month (2025-03), and named months (March 14, 2025 or 14 March 2025).
 * @param {string} text
 * @param {number} [defaultYear]
 * @param {{ dateOrder?: 'mdy'|'dmy' }} [options]
 * @returns {{ date: string|null, month: string|null }}
 */
export function extractDateHint(text, defaultYear = new Date().getFullYear(), options = {}) {
  if (!text) return { date: null, month: null };
  const s = String(text);
  const dateOrder = options.dateOrder === 'dmy' ? 'dmy' : 'mdy';

  // ISO date: 2025-03-14 or 2025/03/14
  const iso = s.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (iso) {
    const mm = iso[2].padStart(2, '0');
    const dd = iso[3].padStart(2, '0');
    return { date: `${iso[1]}-${mm}-${dd}`, month: `${iso[1]}-${mm}` };
  }

  // Numeric M/D/YYYY or D/M/YYYY (also supports -, . separators and 2-digit years)
  const numeric = s.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](20\d{2}|\d{2})\b/);
  if (numeric) {
    const a = Number(numeric[1]);
    const b = Number(numeric[2]);
    const rawYear = numeric[3];
    const yyyy = rawYear.length === 2 ? `20${rawYear}` : rawYear;

    let monthNum;
    let dayNum;
    if (a > 12 && b >= 1 && b <= 12) {
      dayNum = a;
      monthNum = b;
    } else if (b > 12 && a >= 1 && a <= 12) {
      monthNum = a;
      dayNum = b;
    } else if (dateOrder === 'dmy') {
      dayNum = a;
      monthNum = b;
    } else {
      monthNum = a;
      dayNum = b;
    }

    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      const mm = String(monthNum).padStart(2, '0');
      const dd = String(dayNum).padStart(2, '0');
      return { date: `${yyyy}-${mm}-${dd}`, month: `${yyyy}-${mm}` };
    }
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

  // Day-first named month: "14 March 2025"
  const dayFirstNamed = s.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[,\s]+(20\d{2}))?\b/i
  );
  if (dayFirstNamed) {
    const dayNum = Number(dayFirstNamed[1]);
    const mm = MONTH_MAP[dayFirstNamed[2].toLowerCase()];
    const yyyy = dayFirstNamed[3] || String(defaultYear);
    if (dayNum >= 1 && dayNum <= 31) {
      return { date: `${yyyy}-${mm}-${String(dayNum).padStart(2, '0')}`, month: `${yyyy}-${mm}` };
    }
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
