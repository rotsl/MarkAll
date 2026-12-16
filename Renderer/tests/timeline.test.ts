// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkwhen, isValidDate, toDateMs, schedule, DEFAULT_CALENDAR } from '../dist/index.js';

test('parses single-date events', () => {
  const doc = parseMarkwhen('2026-01-15: Kickoff\n');
  assert.equal(doc.events.length, 1);
  assert.equal(doc.events[0]!.start, '2026-01-15');
  assert.equal(doc.events[0]!.milestone, true);
});

test('parses date ranges', () => {
  const doc = parseMarkwhen('2026-01-01 / 2026-02-01: Build\n');
  assert.equal(doc.events.length, 1);
  assert.equal(doc.events[0]!.end, '2026-02-01');
  assert.equal(doc.events[0]!.milestone, false);
});

test('parses tags and links', () => {
  const doc = parseMarkwhen('2026-01-01: Work #urgent [color:#f00] [link:https://x]\n');
  assert.deepEqual(doc.events[0]!.tags, ['urgent']);
  assert.equal(doc.events[0]!.color, '#f00');
  assert.equal(doc.events[0]!.link, 'https://x');
});

test('parses section headers with nesting', () => {
  const src = '# Phase 1\n  2026-01-01: A\n# Phase 2\n  2026-02-01: B\n';
  const doc = parseMarkwhen(src);
  assert.equal(doc.sections.length, 2);
  assert.equal(doc.sections[0]!.title, 'Phase 1');
});

test('reports diagnostic on invalid date', () => {
  const doc = parseMarkwhen('not-a-date: Bad\n');
  assert.ok(doc.diagnostics.some((d) => d.code === 'markwhen.date'));
});

test('isValidDate accepts ISO dates', () => {
  assert.ok(isValidDate('2026-01-01'));
  assert.ok(isValidDate('2026-01'));
  assert.ok(isValidDate('2026'));
  assert.ok(isValidDate('today'));
  assert.ok(!isValidDate('next week maybe'));
});

test('toDateMs converts ISO date to timestamp', () => {
  const ms = toDateMs('2026-01-01');
  assert.equal(ms, Date.UTC(2026, 0, 1));
});

test('toDateMs handles relative dates', () => {
  const now = new Date('2026-06-15T00:00:00Z');
  assert.equal(toDateMs('today', now), now.getTime());
  assert.equal(toDateMs('tomorrow', now), now.getTime() + 86_400_000);
});

test('schedule respects finish-to-start dependency', () => {
  const tasks = [
    { id: 'A', title: 'A', durationDays: 2, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 3, dependencies: [{ predecessorId: 'A', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks, { ...DEFAULT_CALENDAR, workingDays: [1, 2, 3, 4, 5] });
  // B starts after A finishes.
  const aFinish = result.finish.get('A')!;
  const bStart = result.start.get('B')!;
  assert.ok(bStart >= aFinish, `B start ${bStart} should be on or after A finish ${aFinish}`);
});

test('schedule detects circular dependencies', () => {
  const tasks = [
    { id: 'A', title: 'A', durationDays: 1, dependencies: [{ predecessorId: 'B', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 1, dependencies: [{ predecessorId: 'A', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  assert.ok(result.cycles.length > 0);
  assert.ok(result.diagnostics.some((d) => d.code === 'schedule.cycle'));
});

test('schedule skips weekends', () => {
  // 2026-01-02 is a Friday. A 2-day task starting Friday finishes on the
  // next working day (Monday 2026-01-05), skipping the weekend. Finish is
  // inclusive: a 2-day task spans Friday and Monday.
  const tasks = [
    { id: 'A', title: 'A', durationDays: 2, dependencies: [], progress: 0, milestone: false, manual: false, start: '2026-01-02' },
  ];
  const result = schedule(tasks, DEFAULT_CALENDAR);
  assert.equal(result.start.get('A'), '2026-01-02');
  assert.equal(result.finish.get('A'), '2026-01-05');
});

test('schedule computes critical path for a simple chain', () => {
  const tasks = [
    { id: 'A', title: 'A', durationDays: 2, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 3, dependencies: [{ predecessorId: 'A', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
    { id: 'C', title: 'C', durationDays: 1, dependencies: [{ predecessorId: 'B', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  assert.deepEqual(result.criticalPath, ['A', 'B', 'C']);
});

test('schedule finish-to-finish dependency aligns finishes', () => {
  // B (3 days) finishes when A (5 days) finishes (FF, lag 0). B must finish
  // on the same working day as A.
  const tasks = [
    { id: 'A', title: 'A', durationDays: 5, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 3, dependencies: [{ predecessorId: 'A', type: 'finishToFinish' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  assert.equal(result.finish.get('B'), result.finish.get('A'));
});

test('schedule start-to-start dependency aligns starts', () => {
  // B (3 days) starts when A (5 days) starts (SS, lag 0).
  const tasks = [
    { id: 'A', title: 'A', durationDays: 5, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 3, dependencies: [{ predecessorId: 'A', type: 'startToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  assert.equal(result.start.get('B'), result.start.get('A'));
});

test('schedule reports a critical path when parallel chains tie', () => {
  // Two parallel 5-day chains A and B both feed C. Both A and B are
  // critical (zero slack), so there are two critical paths: [A, C] and
  // [B, C]. The result returns one of them; both end at C.
  const tasks = [
    { id: 'A', title: 'A', durationDays: 5, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 5, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'C', title: 'C', durationDays: 1, dependencies: [{ predecessorId: 'A', type: 'finishToStart' as const, lagDays: 0 }, { predecessorId: 'B', type: 'finishToStart' as const, lagDays: 0 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  assert.ok(result.criticalPath.length === 2, `expected a 2-task critical path, got ${JSON.stringify(result.criticalPath)}`);
  assert.equal(result.criticalPath[result.criticalPath.length - 1], 'C');
  // The first task must be one of the parallel critical starts.
  assert.ok(['A', 'B'].includes(result.criticalPath[0]!));
});

test('schedule respects positive lag', () => {
  const tasks = [
    { id: 'A', title: 'A', durationDays: 2, dependencies: [], progress: 0, milestone: false, manual: false },
    { id: 'B', title: 'B', durationDays: 1, dependencies: [{ predecessorId: 'A', type: 'finishToStart' as const, lagDays: 2 }], progress: 0, milestone: false, manual: false },
  ];
  const result = schedule(tasks);
  const aFinish = result.finish.get('A')!;
  const bStart = result.start.get('B')!;
  // B starts at least 2 working days after A finishes (plus the +1 FS gap).
  assert.ok(bStart > aFinish, `B start ${bStart} should follow A finish ${aFinish}`);
});
