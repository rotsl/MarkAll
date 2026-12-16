// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { DEFAULT_CALENDAR, type Task, type DependencyType } from './schedule.js';

export function parseGantt(body:string, attributes = '') {
  const tasks: Task[] = [];
  const pattern = /^\s*([A-Za-z0-9_-]+)\s*:\s*(.+?)\s*\((\d+)d\)(?:\s+after\s+([^\n]+))?\s*$/;
  for (const [index,raw] of body.split(/\r?\n/).entries()) {
    const pin = /\s+start\s+(\d{4}-\d\d-\d\d)\s*$/.exec(raw);
    const line = pin ? raw.slice(0,pin.index) : raw;
    if (!line.trim() || /^\s*(#|\/\/)/.test(line)) continue;
    const match = pattern.exec(line);
    if (!match) throw new Error(`Unrecognised task: ${line.trim()}`);
    if (Number(match[3])>36500) throw new Error("Task exceeds 36500 days.");
    tasks.push({
      id: match[1]!,
      title: match[2]!.trim(),
      durationDays: Number(match[3]),
      progress: 0,
      milestone: Number(match[3]) === 0,
      manual: !!pin,
      start: pin?.[1],
      line: index+1,
      dependencies: (match[4] ?? '').split(',').map((id) => id.trim()).filter(Boolean)
        .map((id) => {
          const dep = /^([\w-]+?)(?::(FS|SS|FF|SF))?([+-]\d+d)?$/.exec(id);
          if (!dep) throw new Error('Invalid dependency: '+id);
          const types: Record<string,DependencyType> = {FS:'finishToStart', SS:'startToStart', FF:'finishToFinish', SF:'startToFinish'};
          const lagDays = parseInt(dep[3] ?? '0',10);
          if (Math.abs(lagDays)>36500) throw new Error('Lag exceeds 36500 days.');
          return {predecessorId:dep[1]!, type:types[dep[2] ?? 'FS']!, lagDays};
        }),
    });
  }
  const calendar = { workingDays: [...DEFAULT_CALENDAR.workingDays], holidays: [] as string[] };
  const holidays = /holidays\s*:\s*\[([^\]]*)\]/.exec(attributes);
  if (holidays) calendar.holidays = holidays[1]!.split(',').map((date) => date.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const days = /calendar\s*:\s*([A-Za-z]{3})\s*-\s*([A-Za-z]{3})/i.exec(attributes);
  if (days) {
    const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const start = names.indexOf(days[1]!.toLowerCase());
    const end = names.indexOf(days[2]!.toLowerCase());
    if (start < 0 || end < 0) throw new Error('Invalid working calendar.');
    calendar.workingDays = [];
    for (let day = start; ; day = (day + 1) % 7) {
      calendar.workingDays.push(day);
      if (day === end) break;
    }
  }
  return {tasks,calendar};
}
