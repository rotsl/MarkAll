// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import type { Diagnostic } from './types.js';

export interface TimelineEvent {
  /** ISO date string, or relative form. */
  start: string;
  /** Optional end date. */
  end?: string;
  /** Event title. */
  title: string;
  /** Optional description. */
  description?: string;
  /** Tags applied to the event. */
  tags: string[];
  /** Optional color. */
  color?: string;
  /** Optional link URL. */
  link?: string;
  /** True if this is a milestone (single point). */
  milestone: boolean;
  /** Group path, e.g. ["Phase 1", "Design"]. */
  group: string[];
  /** Source line number (1-based). */
  line: number;
}

export interface TimelineSection {
  /** Indentation level of the section header. */
  indent: number;
  title: string;
  /** Events directly under this section. */
  events: TimelineEvent[];
  /** Nested sections. */
  children: TimelineSection[];
}

export interface TimelineDocument {
  sections: TimelineSection[];
  events: TimelineEvent[];
  diagnostics: Diagnostic[];
}

/**
 * Parse Markwhen source. Supports the core syntax:
 *   YYYY-MM-DD: Title
 *   YYYY-MM-DD / YYYY-MM-DD: Title
 *   - Title: description
 *   group Section
 *   # Section header (indent-based nesting)
 */
export function parseMarkwhen(source: string): TimelineDocument {
  const diagnostics: Diagnostic[] = [];
  const events: TimelineEvent[] = [];
  const rootSections: TimelineSection[] = [];
  const sectionStack: TimelineSection[] = [];
  const lines = source.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.trim() === '') continue;
    const lineNo = i + 1;

    // Section header via # with indentation.
    const headerMatch = /^(\s*)#\s+(.*)$/.exec(line);
    if (headerMatch) {
      const indent = (headerMatch[1] ?? '').length;
      const title = (headerMatch[2] ?? '').trim();
      const section: TimelineSection = { indent, title, events: [], children: [] };
      while (sectionStack.length && sectionStack[sectionStack.length - 1]!.indent >= indent) {
        sectionStack.pop();
      }
      if (sectionStack.length === 0) {
        rootSections.push(section);
      } else {
        sectionStack[sectionStack.length - 1]!.children.push(section);
      }
      sectionStack.push(section);
      continue;
    }

    // Group directive: group: Name
    const groupMatch = /^(\s*)group\s*:?\s*(.*)$/i.exec(line);
    if (groupMatch) {
      const indent = (groupMatch[1] ?? '').length;
      const title = (groupMatch[2] ?? '').trim();
      const section: TimelineSection = { indent, title, events: [], children: [] };
      while (sectionStack.length && sectionStack[sectionStack.length - 1]!.indent >= indent) {
        sectionStack.pop();
      }
      if (sectionStack.length === 0) rootSections.push(section);
      else sectionStack[sectionStack.length - 1]!.children.push(section);
      sectionStack.push(section);
      continue;
    }

    // Date event.
    const event = parseEventLine(line, lineNo, diagnostics);
    if (event) {
      events.push(event);
      const target = sectionStack[sectionStack.length - 1];
      if (target) target.events.push(event);
    }
  }

  return { sections: rootSections, events, diagnostics };
}

function parseEventLine(
  line: string,
  lineNo: number,
  diagnostics: Diagnostic[],
): TimelineEvent | null {
  // Strip leading list marker.
  const stripped = line.replace(/^\s*[-*]\s+/, '').trim();
  const match = /^(.+?):(?:\s+|$)(.*)$/.exec(stripped) ?? /^([^:]+):(.*)$/.exec(stripped);
  if (!match) return null;
  const datePart = (match[1] ?? '').trim();
  const titlePart = (match[2] ?? '').trim();
  const rangeMatch = /^(.+?)\s*\/\s*(.+)$/.exec(datePart);
  let start: string;
  let end: string | undefined;
  let milestone = false;
  if (rangeMatch) {
    start = (rangeMatch[1] ?? '').trim();
    end = (rangeMatch[2] ?? '').trim();
  } else {
    start = datePart;
    milestone = true;
  }
  if (!isValidDate(start)) {
    diagnostics.push({
      severity: 'warning',
      code: 'markwhen.date',
      message: `Unrecognised date "${start}" on line ${lineNo}.`,
      range: { start: 0, end: line.length, startLine: lineNo, endLine: lineNo },
    });
    return null;
  }
  if (end && !isValidDate(end)) {
    diagnostics.push({
      severity: 'warning',
      code: 'markwhen.date',
      message: `Unrecognised end date "${end}" on line ${lineNo}.`,
      range: { start: 0, end: line.length, startLine: lineNo, endLine: lineNo },
    });
    end = undefined;
  }
  const tags: string[] = [];
  // Strip bracketed attributes first so #f00 inside [color:#f00] is not
  // picked up as a tag.
  const titleNoAttrs = titlePart.replace(/\[(color|link):[^\]]+\]/gi, '');
  const tagMatches = titleNoAttrs.matchAll(/(?:^|\s)#([a-z][\w-]*)/gi);
  for (const tm of tagMatches) tags.push(tm[1]!.toLowerCase());
  const colorMatch = /\[color:\s*(#?[0-9a-zA-Z]+)\]/i.exec(titlePart);
  const linkMatch = /\[link:\s*([^\]]+)\]/i.exec(titlePart);
  return {
    start,
    end,
    title: titleNoAttrs.replace(/(?:^|\s)#([a-z][\w-]*)/gi, '').trim(),
    tags,
    color: colorMatch ? colorMatch[1] : undefined,
    link: linkMatch ? linkMatch[1] : undefined,
    milestone,
    group: [],
    line: lineNo,
  };
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const SHORT_DATE_RE = /^\d{4}-\d{2}$/;
const YEAR_RE = /^\d{4}$/;
const RELATIVE_RE = /^(today|tomorrow|yesterday|now|in\s+\d+\s+(day|week|month|year)s?|next\s+(week|month|year)|last\s+(week|month|year))$/i;

/** Returns true if the given string looks like a parseable date. */
export function isValidDate(s: string): boolean {
  if (ISO_DATE_RE.test(s)) {
    const ms = Date.parse(s.slice(0,10)+'T00:00:00Z');
    return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(s.slice(0,10)) && Number.isFinite(Date.parse(s));
  }
  if (SHORT_DATE_RE.test(s)) return Number(s.slice(5))>=1 && Number(s.slice(5))<=12;
  if (YEAR_RE.test(s)) return true;
  if (RELATIVE_RE.test(s)) return true;
  return false;
}

/** Convert a Markwhen date string to a Unix timestamp (ms), or null. */
export function toDateMs(s: string, now: Date = new Date()): number | null {
  if (ISO_DATE_RE.test(s)) {
    const d = new Date(s.includes('T') || s.includes(' ') ? s : s + 'T00:00:00Z');
    const ms = d.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (SHORT_DATE_RE.test(s)) {
    const d = new Date(s + '-01T00:00:00Z');
    const ms = d.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (YEAR_RE.test(s)) {
    return Date.UTC(Number.parseInt(s, 10), 0, 1);
  }
  const rel = RELATIVE_RE.exec(s);
  if (rel) {
    const word = rel[0]!.toLowerCase();
    if (word === 'today' || word === 'now') return now.getTime();
    if (word === 'tomorrow') return now.getTime() + 86_400_000;
    if (word === 'yesterday') return now.getTime() - 86_400_000;
    const inMatch = /^in\s+(\d+)\s+(day|week|month|year)s?$/i.exec(word);
    if (inMatch) {
      const n = Number.parseInt(inMatch[1]!, 10);
      const unit = inMatch[2]!.toLowerCase();
      const d = new Date(now);
      if (unit === 'day') d.setDate(d.getDate() + n);
      else if (unit === 'week') d.setDate(d.getDate() + n * 7);
      else if (unit === 'month') d.setMonth(d.getMonth() + n);
      else if (unit === 'year') d.setFullYear(d.getFullYear() + n);
      return d.getTime();
    }
    const nextMatch = /^next\s+(week|month|year)$/i.exec(word);
    if (nextMatch) {
      const d = new Date(now);
      const unit = nextMatch[1]!.toLowerCase();
      if (unit === 'week') d.setDate(d.getDate() + 7);
      else if (unit === 'month') d.setMonth(d.getMonth() + 1);
      else if (unit === 'year') d.setFullYear(d.getFullYear() + 1);
      return d.getTime();
    }
    const lastMatch = /^last\s+(week|month|year)$/i.exec(word);
    if (lastMatch) {
      const d = new Date(now);
      const unit = lastMatch[1]!.toLowerCase();
      if (unit === 'week') d.setDate(d.getDate() - 7);
      else if (unit === 'month') d.setMonth(d.getMonth() - 1);
      else if (unit === 'year') d.setFullYear(d.getFullYear() - 1);
      return d.getTime();
    }
  }
  return null;
}
