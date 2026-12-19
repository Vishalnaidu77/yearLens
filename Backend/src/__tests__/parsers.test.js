import { describe, expect, it } from 'vitest';
import { assignEvidenceIds, parseSource } from '../parsers/index.js';
import { escapeCsvCell, escapeHtml } from '../utils/textUtils.js';

describe('Multi-format parsers', () => {
  it('parses markdown journal notes with dates, tags, and private markers', () => {
    const raw = `## 2025-02-14 — Deep focus week
Finished prototype with calm energy. #flow

## 2025-04-02 — [PRIVATE] Clinic visit
Routine checkup with doctor. #private`;

    const items = parseSource({ name: 'journal.md', content: raw, defaultYear: 2025 });
    expect(items).toHaveLength(2);
    expect(items[0].month).toBe('2025-02');
    expect(items[0].isPrivate).toBe(false);
    expect(items[0].tags).toContain('flow');
    expect(items[1].isPrivate).toBe(true);
  });

  it('parses CSV rows, detects private flag, and builds non-private monthly rollup', () => {
    const csv = `date,category,description,amount,private
2025-03-01,Takeout,Late night noodles,40,false
2025-03-10,Takeout,Pizza after deploy,50,false
2025-04-05,Health,Private lab bill,240,true`;

    const items = parseSource({ name: 'expenses.csv', content: csv, defaultYear: 2025 });
    const rollup = items.find((i) => i.tags.includes('rollup'));
    expect(rollup).toBeDefined();
    expect(rollup.text).toContain('2025-03: 2 entries | total amount: 90');
    expect(rollup.text).not.toContain('240');

    const healthRow = items.find((i) => i.text.includes('Private lab bill'));
    expect(healthRow.isPrivate).toBe(true);
  });

  it('parses iCalendar (.ics) events including folded lines and CLASS:PRIVATE', () => {
    const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART:20250514T100000Z
DTEND:20250514T120000Z
SUMMARY:Launch Demo
 with Team
CATEGORIES:Milestone
END:VEVENT
BEGIN:VEVENT
DTSTART:20250601T090000Z
DTEND:20250601T100000Z
SUMMARY:Personal Doctor
CLASS:PRIVATE
END:VEVENT
END:VCALENDAR`;

    const items = parseSource({ name: 'cal.ics', content: ics, defaultYear: 2025 });
    const demo = items.find((i) => i.text.includes('Launch Demo'));
    expect(demo).toBeDefined();
    expect(demo.text).toContain('(2h)');
    const doctor = items.find((i) => i.text.includes('Personal Doctor'));
    expect(doctor.isPrivate).toBe(true);
  });

  it('parses JSON project logs and throws clean error on malformed JSON', () => {
    const json = JSON.stringify([
      { date: '2025-05-15', title: 'v1 Launch', status: 'shipped', note: '420 users', tags: ['milestone'] },
    ]);
    const items = parseSource({ name: 'log.json', content: json, defaultYear: 2025 });
    expect(items).toHaveLength(1);
    expect(items[0].month).toBe('2025-05');

    expect(() => parseSource({ name: 'bad.json', content: '{not json' })).toThrow(/Could not parse JSON/);
  });

  it('deduplicates identical entries and assigns sequential ev_XXX IDs', () => {
    const raw = [
      { sourceName: 'a.md', sourceType: 'journal', month: '2025-01', text: 'Same reflection entry' },
      { sourceName: 'b.md', sourceType: 'journal', month: '2025-01', text: 'Same reflection entry' },
      { sourceName: 'b.md', sourceType: 'journal', month: '2025-02', text: 'New entry' },
    ];
    const { accepted, duplicatesSkipped } = assignEvidenceIds(raw, [], 'src_1');
    expect(accepted).toHaveLength(2);
    expect(duplicatesSkipped).toBe(1);
    expect(accepted[0].id).toBe('ev_001');
    expect(accepted[1].id).toBe('ev_002');
  });

  it('neutralizes CSV formula injection and escapes HTML safely', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeHtml('<script>alert("x")</script>')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });

  it('parses M/D/YYYY numeric dates, TSV delimiter, title+description, energy_rating, currency, and is_private', () => {
    const tsv = [
      'date\ttitle\tdescription\tcategory\tenergy_rating\tamount\tcurrency\tis_private',
      '1/8/2025\tMorning routine\tA steady morning routine.\tjournal\t4\t\t\tFALSE',
      '1/17/2025\tFocus session\tCompleted weekly report.\tactivity\t4\t\t\tFALSE',
      '1/22/2025\tDesk supplies\tBought notebook.\texpense\t\t900\tINR\tFALSE',
      '4/12/2025\tAtlas pressure\tMultiple deadlines.\tjournal\t1\t\t\tTRUE',
      '8/14/2025\tPersonal note\tBrief check-in.\tjournal\t\t\t\tTRUE',
    ].join('\n');

    const items = parseSource({ name: 'year-log.csv', content: tsv, defaultYear: 2025 });
    const rollup = items.find((i) => i.tags.includes('rollup'));
    expect(rollup).toBeDefined();
    expect(rollup.text).toContain('2025-01: 3 entries | avg energy_rating: 4 | total amount: 900 INR');

    const janMorning = items.find((i) => i.text.includes('Morning routine'));
    expect(janMorning.date).toBe('2025-01-08');
    expect(janMorning.month).toBe('2025-01');
    expect(janMorning.text).toContain('A steady morning routine.');
    expect(janMorning.text).toContain('energy_rating: 4');
    expect(janMorning.isPrivate).toBe(false);

    const desk = items.find((i) => i.text.includes('Desk supplies'));
    expect(desk.date).toBe('2025-01-22');
    expect(desk.text).toContain('amount: 900 INR');

    const aprPrivate = items.find((i) => i.text.includes('Atlas pressure'));
    expect(aprPrivate.date).toBe('2025-04-12');
    expect(aprPrivate.month).toBe('2025-04');
    expect(aprPrivate.isPrivate).toBe(true);
  });

  it('infers DD/MM/YYYY ordering when day values exceed 12 first', () => {
    const csv = `date,title,category
17/01/2025,Deep work,activity
08/01/2025,Morning note,journal`;

    const items = parseSource({ name: 'dmy.csv', content: csv, defaultYear: 2025 });
    expect(items[0].date).toBe('2025-01-17');
    expect(items[1].date).toBe('2025-01-08');
  });
});
