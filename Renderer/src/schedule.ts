// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { toDateMs } from './timeline.js';

export type DependencyType =
  | 'finishToStart' // FS: B starts after A finishes
  | 'startToStart' // SS: B starts when A starts
  | 'finishToFinish' // FF: B finishes when A finishes
  | 'startToFinish'; // SF: B finishes when A starts (rare)

export interface Task {
  id: string;
  line?: number;
  title: string;
  /** Manual start date (ISO). Optional; computed if absent. */
  start?: string;
  /** Duration in working days. */
  durationDays: number;
  /** Dependencies on other task ids. */
  dependencies: TaskDependency[];
  /** Completion percentage 0-100. */
  progress: number;
  /** True if this task is a milestone (zero duration). */
  milestone: boolean;
  /** Parent task id, for nested task hierarchies. */
  parent?: string;
  /** Assigned resource name, optional. */
  resource?: string;
  /** True when scheduling was manually pinned. */
  manual: boolean;
}

export interface TaskDependency {
  predecessorId: string;
  type: DependencyType;
  /** Lead (negative) or lag (positive) in working days. */
  lagDays: number;
}

export interface ScheduleResult {
  /** Map from task id to computed start (ISO date). */
  start: Map<string, string>;
  /** Map from task id to computed finish (ISO date). */
  finish: Map<string, string>;
  /** Task ids on the longest critical path, in order. */
  criticalPath: string[];
  /** All critical paths when parallel chains tie. Each is a list of task ids. */
  criticalPaths: string[][];
  /** Total project duration in working days. */
  duration: number;
  /** Detected dependency cycles, as lists of task ids. */
  cycles: string[][];
  /** Diagnostics produced during scheduling. */
  diagnostics: { severity: 'error' | 'warning'; code: string; message: string }[];
}

export interface WorkingCalendar {
  /** Days of week that are working days, 0 (Sun) to 6 (Sat). */
  workingDays: number[];
  /** Holiday dates in YYYY-MM-DD form. */
  holidays: string[];
}

export const DEFAULT_CALENDAR: WorkingCalendar = {
  workingDays: [1, 2, 3, 4, 5],
  holidays: [],
};

/**
 * Compute a forward schedule using the precedence diagramming method.
 * Honours finish-to-start, start-to-start, finish-to-finish, and
 * start-to-finish dependencies with lead/lag in working days.
 */
export function schedule(
  tasks: Task[],
  calendar: WorkingCalendar = DEFAULT_CALENDAR,
): ScheduleResult {
  const diagnostics: ScheduleResult['diagnostics'] = [];
  const cycles = detectCycles(tasks);
  for (const c of cycles) {
    diagnostics.push({
      severity: 'error',
      code: 'schedule.cycle',
      message: `Circular dependency: ${c.join(' -> ')}`,
    });
  }
  const start = new Map<string, string>();
  const finish = new Map<string, string>();
  const byId = new Map(tasks.map((t) => [t.id, t]));

  // Topological order via Kahn's algorithm on FS dependencies.
  const order = topologicalOrder(tasks, cycles);

  const projectStart = earliestManualStart(tasks);
  for (const id of order) {
    const task = byId.get(id)!;
    let earliestMs: number;
    if (task.manual && task.start) {
      earliestMs = toDateMs(task.start) ?? projectStart;
    } else if (task.start) {
      earliestMs = toDateMs(task.start) ?? projectStart;
    } else {
      earliestMs = projectStart;
      for (const dep of task.dependencies) {
        const pred = byId.get(dep.predecessorId);
        if (!pred) {
          diagnostics.push({
            severity: 'warning',
            code: 'schedule.missingDep',
            message: `Task ${id} depends on unknown task ${dep.predecessorId}.`,
          });
          continue;
        }
        const predStartMs = start.get(dep.predecessorId) ? toDateMs(start.get(dep.predecessorId)!)! : projectStart;
        const predFinishMs = finish.get(dep.predecessorId) ? toDateMs(finish.get(dep.predecessorId)!)! : projectStart;
        // Compute the candidate start in working-day space, then convert
        // back to a timestamp. Using working-day arithmetic keeps FF and SF
        // dependencies consistent with the forward pass that uses them.
        const predStartDays = countWorkingDays(projectStart, predStartMs, calendar);
        const predFinishDays = countWorkingDays(projectStart, predFinishMs, calendar);
        const durDays = task.durationDays;
        let candidateDays: number;
        switch (dep.type) {
          case 'finishToStart':
            // B starts at or after A finishes; finish is inclusive so B
            // starts on the next working day after A's finish, plus lag.
            candidateDays = predFinishDays + 1 + dep.lagDays;
            break;
          case 'startToStart':
            candidateDays = predStartDays + dep.lagDays;
            break;
          case 'finishToFinish':
            // B finishes at or after A finishes (+lag); B starts
            // B_duration-1 working days before its finish.
            candidateDays = predFinishDays + dep.lagDays - (durDays - 1);
            break;
          case 'startToFinish':
            candidateDays = predStartDays + dep.lagDays - (durDays - 1);
            break;
        }
        const candidate = addWorkingDays(projectStart, candidateDays, calendar);
        const snapped = nextWorkingDay(candidate, calendar);
        if (snapped > earliestMs) earliestMs = snapped;
      }
    }
    earliestMs = nextWorkingDay(earliestMs, calendar);
    const startIso = toIsoDate(earliestMs);
    start.set(id, startIso);
    // Finish is the last working day of the task (inclusive). A 5-day task
    // starting Monday finishes Friday; a milestone (0 days) finishes on its
    // start date. addWorkingDays(start, N-1) gives the Nth working day on
    // or after start; for N=0 we keep finish == start.
    const finishMs = task.durationDays === 0
      ? earliestMs
      : addWorkingDays(earliestMs, task.durationDays - 1, calendar);
    finish.set(id, toIsoDate(finishMs));
  }

  // Critical path: forward earliest, backward latest, slack == 0.
  const { criticalPath, criticalPaths, duration } = computeCriticalPath(tasks, start, finish, calendar, cycles);

  return { start, finish, criticalPath, criticalPaths, duration, cycles, diagnostics };
}

function earliestManualStart(tasks: Task[]): number {
  let earliest = Number.POSITIVE_INFINITY;
  for (const t of tasks) {
    if (t.start) {
      const ms = toDateMs(t.start);
      if (ms !== null && ms < earliest) earliest = ms;
    }
  }
  if (!Number.isFinite(earliest)) return Date.now();
  return earliest;
}

function detectCycles(tasks: Task[]): string[][] {
  const adj = new Map<string, string[]>();
  for (const t of tasks) {
    adj.set(t.id, t.dependencies.map((d) => d.predecessorId));
  }
  const cycles: string[][] = [];
  const state = new Map<string, 'white' | 'gray' | 'black'>();
  const dfs = (node: string, stack: string[]) => {
    state.set(node, 'gray');
    stack.push(node);
    for (const next of adj.get(node) ?? []) {
      const s = state.get(next);
      if (s === 'gray') {
        const idx = stack.indexOf(next);
        if (idx >= 0) cycles.push([...stack.slice(idx), next]);
      } else if (s !== 'black') {
        dfs(next, stack);
      }
    }
    stack.pop();
    state.set(node, 'black');
  };
  for (const t of tasks) if (!state.has(t.id)) dfs(t.id, []);
  return cycles;
}

function topologicalOrder(tasks: Task[], cycles: string[][]): string[] {
  // If cycles exist, fall back to source order so the scheduler still
  // produces output (with diagnostics) instead of deadlocking.
  if (cycles.length > 0) return tasks.map((t) => t.id);
  const indeg = new Map<string, number>(tasks.map((t) => [t.id, 0]));
  const adj = new Map<string, string[]>();
  for (const t of tasks) adj.set(t.id, []);
  for (const t of tasks) {
    for (const d of t.dependencies) {
      adj.get(d.predecessorId)!.push(t.id);
      indeg.set(t.id, (indeg.get(t.id) ?? 0) + 1);
    }
  }
  const queue: string[] = [];
  for (const [id, deg] of indeg) if (deg === 0) queue.push(id);
  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of adj.get(id) ?? []) {
      indeg.set(next, (indeg.get(next) ?? 0) - 1);
      if (indeg.get(next) === 0) queue.push(next);
    }
  }
  // Stable fallback in case of edge cases.
  if (order.length !== tasks.length) return tasks.map((t) => t.id);
  return order;
}

function nextWorkingDay(ms: number, calendar: WorkingCalendar): number {
  let d = new Date(ms);
  let guard = 0;
  while (guard++ < 366 * 2) {
    if (calendar.workingDays.includes(d.getUTCDay()) && !calendar.holidays.includes(toIsoDate(d.getTime()))) {
      return d.getTime();
    }
    d = new Date(d.getTime() + 86_400_000);
  }
  return ms;
}

function addWorkingDays(ms: number, days: number, calendar: WorkingCalendar): number {
  if (days === 0) return ms;
  let cur = ms;
  const step = days >= 0 ? 86_400_000 : -86_400_000;
  let remaining = Math.abs(days);
  let guard = 0;
  while (remaining > 0 && guard++ < 366 * 5) {
    cur += step;
    const d = new Date(cur);
    if (calendar.workingDays.includes(d.getUTCDay()) && !calendar.holidays.includes(toIsoDate(cur))) {
      remaining -= 1;
    }
  }
  return cur;
}

/** Count working days between two timestamps (exclusive of start, inclusive of end). */
function countWorkingDays(startMs: number, endMs: number, calendar: WorkingCalendar): number {
  if (endMs <= startMs) return 0;
  let count = 0;
  let cur = startMs;
  let guard = 0;
  while (cur < endMs && guard++ < 366 * 5) {
    cur += 86_400_000;
    const d = new Date(cur);
    if (calendar.workingDays.includes(d.getUTCDay()) && !calendar.holidays.includes(toIsoDate(cur))) {
      count += 1;
    }
  }
  return count;
}

function computeCriticalPath(
  tasks: Task[],
  start: Map<string, string>,
  finish: Map<string, string>,
  calendar: WorkingCalendar,
  cycles: string[][],
): { criticalPath: string[]; criticalPaths: string[][]; duration: number } {
  if (cycles.length > 0 || tasks.length === 0) return { criticalPath: [], criticalPaths: [], duration: 0 };
  const byId = new Map(tasks.map((t) => [t.id, t]));

  // Work entirely in working-day offsets from the project start. This keeps
  // the forward and backward passes consistent and avoids mixing calendar
  // milliseconds with working-day arithmetic.
  const projectStartMs = Math.min(...tasks.map((t) => toDateMs(start.get(t.id)!) ?? 0));
  const workingDayOf = (ms: number): number => countWorkingDays(projectStartMs, ms, calendar);
  const fromDay = (days: number): number => addWorkingDays(projectStartMs, days, calendar);

  // Forward earliest start (es) and earliest finish (ef) in working-day
  // units. Finish is inclusive: a 1-day task has ef == es.
  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  for (const t of tasks) {
    es.set(t.id, workingDayOf(toDateMs(start.get(t.id)!) ?? projectStartMs));
    ef.set(t.id, workingDayOf(toDateMs(finish.get(t.id)!) ?? projectStartMs));
  }
  const projectEndDay = Math.max(...[...ef.values()]);

  // Successor adjacency with dependency metadata.
  const successors = new Map<string, { id: string; dep: TaskDependency }[]>();
  for (const t of tasks) successors.set(t.id, []);
  for (const t of tasks) {
    for (const d of t.dependencies) {
      if (!successors.has(d.predecessorId)) successors.set(d.predecessorId, []);
      successors.get(d.predecessorId)!.push({ id: t.id, dep: d });
    }
  }

  // Backward latest finish (lf) and latest start (ls) in working-day units.
  // Constraints mirror the forward pass exactly:
  //   FS: succ starts at predecessor_finish + 1 + lag  =>  pred_lf = succ_ls - 1 - lag
  //   SS: succ starts at predecessor_start + lag       =>  pred_ls = succ_ls - lag
  //   FF: succ finishes at predecessor_finish + lag    =>  pred_lf = succ_lf - lag
  //   SF: succ finishes at predecessor_start + lag     =>  pred_ls = succ_lf - lag
  const lf = new Map<string, number>();
  const ls = new Map<string, number>();
  const processed = new Set<string>();
  const processLatest = (id: string): void => {
    if (processed.has(id)) return;
    processed.add(id);
    const succ = successors.get(id) ?? [];
    const curDur = byId.get(id)!.durationDays;
    let lfDay: number;
    if (succ.length === 0) {
      lfDay = projectEndDay;
    } else {
      lfDay = Number.POSITIVE_INFINITY;
      for (const { id: sId, dep } of succ) {
        processLatest(sId);
        const succLsDay = ls.get(sId)!;
        const succLfDay = lf.get(sId)!;
        let constraint: number;
        switch (dep.type) {
          case 'finishToStart':
            constraint = succLsDay - 1 - dep.lagDays;
            break;
          case 'startToStart':
            // pred must start early enough that succ can start lag days later.
            // pred_ls <= succ_ls - lag; pred_lf = pred_ls + (curDur - 1).
            constraint = succLsDay - dep.lagDays + (curDur - 1);
            break;
          case 'finishToFinish':
            constraint = succLfDay - dep.lagDays;
            break;
          case 'startToFinish':
            // succ finishes at pred_start + lag; pred is otherwise unconstrained.
            constraint = Number.POSITIVE_INFINITY;
            break;
          default:
            constraint = succLsDay;
        }
        if (constraint < lfDay) lfDay = constraint;
      }
    }
    lf.set(id, lfDay);
    // ls = lf - (duration - 1); a milestone (dur 0) has ls == lf.
    ls.set(id, lfDay - (curDur - 1 < 0 ? 0 : curDur - 1));
  };
  for (const t of tasks) processLatest(t.id);

  // Slack = ls - es (working-day units). Zero slack => critical.
  const slack = new Map<string, number>();
  for (const t of tasks) {
    slack.set(t.id, (ls.get(t.id) ?? 0) - (es.get(t.id) ?? 0));
  }

  // Collect every critical path by walking forward along zero-slack edges.
  // When a node has multiple zero-slack successors, each branch is a
  // separate critical path.
  const criticalPaths: string[][] = [];
  const walk = (current: string, path: string[]): void => {
    const newPath = [...path, current];
    const succ = (successors.get(current) ?? [])
      .filter((s) => slack.get(s.id) === 0)
      .map((s) => s.id);
    if (succ.length === 0) {
      criticalPaths.push(newPath);
      return;
    }
    for (const s of succ) walk(s, newPath);
  };
  const starts = tasks.filter((t) => t.dependencies.length === 0 && slack.get(t.id) === 0);
  if (starts.length === 0) {
    // Fall back to any zero-slack task.
    const any = tasks.find((t) => slack.get(t.id) === 0);
    if (any) walk(any.id, []);
  } else {
    for (const s of starts) walk(s.id, []);
  }
  // Return the longest critical path; ties broken by source order.
  const criticalPath = criticalPaths.length > 0
    ? criticalPaths.reduce((a, b) => (b.length > a.length ? b : a))
    : [];

  const duration = projectEndDay - workingDayOf(projectStartMs);
  return { criticalPath, criticalPaths, duration };
}

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
