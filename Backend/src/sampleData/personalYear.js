/**
 * Curated realistic Personal Year dataset (2025) featuring:
 * - Multiple heterogeneous formats (journal .md, calendar .ics, expense .csv, project log .json)
 * - Deliberate turning points & energy drains
 * - Deliberate August evidence gap (thin/no data) for honesty testing
 * - Deliberate private items (health, salary, family) for privacy verification testing
 */
export const PERSONAL_YEAR_SAMPLE = {
  mode: 'personal',
  title: 'Maya — 2025 Personal Reflection',
  year: 2025,
  privacyTerms: ['Dr. Patel', 'thyroid', '$142k', 'divorce'],
  sources: [
    {
      name: 'journal-2025.md',
      sourceType: 'journal',
      isPrivate: false,
      content: `## 2025-01-12 — Fresh energy and too many promises
Kicked off the year energized. Wrote down five ambitious goals: ship my side project, run a half-marathon, read 24 books, take Fridays slow, and learn Rust. Already feeling a pull to say yes to every consulting inquiry. #goals #energy

## 2025-02-08 — Quiet momentum
Built the first working prototype of the bookmark tool over two rainy weekends. Zero meetings on Tuesdays and Thursdays made me feel sharp again. Sleep is consistent at 7.5 hours. #flow

## 2025-03-19 — The crunch starts
Picked up an urgent legacy migration contract while still promising friends I'd finish the launch beta. Slept under 6 hours four nights in a row. Felt irritable and stopped journaling for ten days. #burnout #drain

## 2025-04-04 — [PRIVATE] Health checkup note
Follow-up appointment with Dr. Patel about recurring fatigue and thyroid screening results. Need to keep this strictly out of any shared year summary. #private

## 2025-04-22 — Turning point: said no to a retainer
Turned down a lucrative six-month maintenance retainer after realizing the March crunch killed my joy for building. Felt terrifying for 48 hours, then strangely relieved. Rebooked morning walks. #turning_point

## 2025-05-15 — Best creative streak
Shipped the public v1 of my side project to 420 early users! Got three heartfelt emails from librarians using it. Energy stayed surprisingly steady because I kept mornings meeting-free. #milestone #joy

## 2025-06-28 — Halfway honesty check
I haven't touched Rust once since February, and I only ran 4 times in June. Instead of beating myself up, I noticed my happiest weeks were always the ones with fewer open commitments. #reflection

## 2025-07-11 — Travel reset and family stress
Took a week in the mountains and felt clear-headed. Also received tough news about my cousin's divorce which left me emotionally stretched at the end of July. [PRIVATE] #family #private

## 2025-09-09 — Rebuilding rhythm after a blank month
Realized I barely wrote anything down in August — laptop mostly closed during family visits and a slow stretch. Easing back in with a 20-minute morning sketch habit instead of a rigid 5-goal spreadsheet. #reset

## 2025-10-18 — Mentoring spark
Ran a Saturday workshop for junior devs and left buzzing with energy. Teaching gave me more fulfillment than solo coding this quarter. Maybe next year needs more community and fewer solo sprints. #energy #teaching

## 2025-11-24 — Second meeting creep
Notice my calendar filled back up with "quick syncs" during product planning. Late-night food delivery crept up again just like March. Same warning sign, earlier catch this time. #blindspot #drain

## 2025-12-10 — End-of-year calm
Closed out Q4 with one finished project, real friendships strengthened, and a much smaller ego about dropping Rust. Next year doesn't need more hustle — it needs protected mornings and honest scope. #reflection`,
    },
    {
      name: 'expenses-2025.csv',
      sourceType: 'csv',
      isPrivate: false,
      content: `date,category,description,amount,private
2025-01-18,Fitness,Half-marathon training plan & shoes,165,false
2025-02-14,Tools,Hosting and domain renewals,42,false
2025-03-11,Takeout,Late-night ramen delivery during crunch,38,false
2025-03-21,Takeout,Thai takeout after 10pm deploy,46,false
2025-03-27,Coffee,Triple espresso & cafe snacks,29,false
2025-04-06,Health,Lab panel with Dr. Patel,240,true
2025-05-09,Income,Negotiated final salary package adjustment $142k,142000,true
2025-05-20,Celebration,Dinner with friends after v1 launch,94,false
2025-06-15,Books,Three design & systems thinking books,68,false
2025-07-08,Travel,Mountain cabin getaway,410,false
2025-10-19,Community,Workshop snacks & print handouts,85,false
2025-11-19,Takeout,Late-night pizza during planning week,44,false
2025-11-26,Takeout,Workday delivery lunch streak,52,false
2025-12-03,Books,Annual reflection notebook,28,false`,
    },
    {
      name: 'calendar-highlights-2025.ics',
      sourceType: 'ics',
      isPrivate: false,
      content: `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
DTSTART:20250211T090000Z
DTEND:20250211T120000Z
SUMMARY:Deep Work — Prototype Sprint
CATEGORIES:Focus
END:VEVENT
BEGIN:VEVENT
DTSTART:20250317T130000Z
DTEND:20250317T180000Z
SUMMARY:Back-to-back Legacy Migration Syncs
CATEGORIES:Meetings
ATTENDEE:mailto:a@example.com
ATTENDEE:mailto:b@example.com
ATTENDEE:mailto:c@example.com
ATTENDEE:mailto:d@example.com
END:VEVENT
BEGIN:VEVENT
DTSTART:20250324T140000Z
DTEND:20250324T173000Z
SUMMARY:Emergency Triage & Stakeholder Calls
CATEGORIES:Meetings
ATTENDEE:mailto:a@example.com
ATTENDEE:mailto:b@example.com
ATTENDEE:mailto:e@example.com
END:VEVENT
BEGIN:VEVENT
DTSTART:20250404T100000Z
DTEND:20250404T110000Z
SUMMARY:Medical follow-up Dr. Patel
CLASS:PRIVATE
END:VEVENT
BEGIN:VEVENT
DTSTART:20250514T160000Z
DTEND:20250514T173000Z
SUMMARY:Public v1 Launch Demo
CATEGORIES:Milestone
END:VEVENT
BEGIN:VEVENT
DTSTART:20251018T093000Z
DTEND:20251018T133000Z
SUMMARY:Junior Dev Saturday Workshop
CATEGORIES:Community
ATTENDEE:mailto:dev1@example.com
ATTENDEE:mailto:dev2@example.com
ATTENDEE:mailto:dev3@example.com
END:VEVENT
BEGIN:VEVENT
DTSTART:20251120T120000Z
DTEND:20251120T163000Z
SUMMARY:Q1 Planning Sync Marathon
CATEGORIES:Meetings
ATTENDEE:mailto:a@example.com
ATTENDEE:mailto:b@example.com
ATTENDEE:mailto:c@example.com
END:VEVENT
END:VCALENDAR`,
    },
    {
      name: 'project-log-2025.json',
      sourceType: 'project_log',
      isPrivate: false,
      content: JSON.stringify(
        [
          {
            date: '2025-01-28',
            title: 'Bookmark Tool Architecture',
            status: 'started',
            note: 'Defined minimal local-first sync scope. Excitement high.',
            tags: ['side-project'],
          },
          {
            date: '2025-03-30',
            title: 'Legacy Migration Contract',
            status: 'exhausting',
            note: 'Scope doubled mid-month with no extra timeline. Absorbed weekend hours.',
            tags: ['client', 'drain'],
          },
          {
            date: '2025-05-15',
            title: 'Bookmark Tool v1 Launch',
            status: 'shipped',
            note: '420 signups in week one; zero critical bugs. User notes highlighted search speed.',
            tags: ['side-project', 'milestone'],
          },
          {
            date: '2025-11-28',
            title: 'Q4 Scope Review',
            status: 'course-corrected',
            note: 'Cut 3 speculative features before December to preserve energy for year-end close.',
            tags: ['scope'],
          },
        ],
        null,
        2
      ),
    },
  ],
};
