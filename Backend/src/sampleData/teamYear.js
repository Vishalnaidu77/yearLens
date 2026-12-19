/**
 * Curated realistic Team Year dataset (2025) for Product Squad evaluation:
 * - Sprint retrospectives, meeting load CSV, ship log JSON
 * - Deliberate July gap & private HR/conflict entries
 */
export const TEAM_YEAR_SAMPLE = {
  mode: 'team',
  title: 'Atlas Product Squad — 2025 Retrospective',
  year: 2025,
  privacyTerms: ['PIP', 'severance', 'Jordan'],
  sources: [
    {
      name: 'sprint-retros-2025.md',
      sourceType: 'retro',
      isPrivate: false,
      content: `## 2025-01-24 — Sprint 1 Retro
Strong alignment on Q1 reliability goals. Engineers felt heard during backlog refinement. Concern: on-call rotation docs are outdated. #reliability

## 2025-02-28 — Sprint 3 Retro
Cut recurring standup from 30 min to 12 min async-first check-in. Morale jumped immediately and PR review turnaround dropped below 6 hours. #velocity

## 2025-04-04 — Sprint 6 Retro
Heavy context switching after two unscheduled executive demo requests landed mid-sprint. Team missed sprint commitments for the first time this year and weekend alerts spiked. #interrupts #drain

## 2025-05-16 — Sprint 9 Retro (Turning Point)
Introduced the "Shield Role" — one rotating engineer triages ad-hoc requests each sprint while the rest protect deep-work blocks. Immediately cut unplanned interruptions in half. #turning_point

## 2025-06-20 — [PRIVATE] HR & Performance Note
Private note regarding Jordan entering a formal PIP review and discussing potential team restructuring or severance options. Strictly confidential. #private

## 2025-08-29 — Sprint 15 Retro
Back from a sparse July where most folks took staggered PTO (very few retro logs captured). Shipping cadence picked up cleanly for the checkout redesign beta. #shipping

## 2025-10-10 — Sprint 18 Retro
Checkout redesign launched with 22% faster load time and zero rollback incidents! Celebrated cross-team pairing with Design and Support. #milestone

## 2025-11-21 — Sprint 21 Retro
Same blind spot resurfaced: late-stage stakeholder requests bypassed the Shield Role before holidays. Team fatigue score dipped from 4.1 to 2.9. #blindspot #drain

## 2025-12-09 — Year-End Team Reflection
Everyone appreciated the async standup shift and Shield Role when enforced. Top ask for next year: hold the intake boundary firmly and invest in onboarding docs early in Q1.`,
    },
    {
      name: 'team-metrics-2025.csv',
      sourceType: 'csv',
      isPrivate: false,
      content: `date,category,description,hours,private
2025-01-15,Meetings,Weekly recurring team syncs per engineer,5.5,false
2025-02-20,Meetings,Async standup shift reduced sync load,3.2,false
2025-04-05,Interrupts,Unplanned executive demo fire drills,14.5,false
2025-04-12,OnCall,Weekend incident triage hours,9.0,false
2025-05-22,Interrupts,Shield Role absorbed ad-hoc triage,6.2,false
2025-06-18,HR,Confidential Jordan PIP review meeting,2.0,true
2025-09-14,Pairing,Design and engineering checkout sessions,8.0,false
2025-10-08,Launch,Checkout v2 rollout monitoring,5.0,false
2025-11-18,Interrupts,Holiday promo scope additions bypassed intake,13.0,false
2025-12-04,Docs,Runbook refresh workshop,4.0,false`,
    },
    {
      name: 'delivery-log-2025.json',
      sourceType: 'project_log',
      isPrivate: false,
      content: JSON.stringify(
        [
          {
            date: '2025-02-28',
            title: 'Async Standup Experiment',
            status: 'adopted',
            note: 'PR review cycle time improved from 18h to 5.5h.',
            tags: ['process'],
          },
          {
            date: '2025-05-16',
            title: 'Shield Role Policy',
            status: 'adopted',
            note: 'Protected core feature sprint velocity against mid-sprint requests.',
            tags: ['process', 'turning_point'],
          },
          {
            date: '2025-10-10',
            title: 'Checkout Redesign GA',
            status: 'shipped',
            note: '22% faster load time, zero rollbacks, positive Support feedback.',
            tags: ['milestone'],
          },
        ],
        null,
        2
      ),
    },
  ],
};
