#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * Lightweight mutation testing for MarkAll critical subsystems.
 *
 * For each mutation, this script:
 *   1. Applies a controlled source-code change to a copy of the engine.
 *   2. Rebuilds and runs the test suite against the mutated copy.
 *   3. Records whether the test suite caught the mutation (a test failed).
 *
 * A mutation is "killed" (good) if at least one test fails. A mutation that
 * survives (no test fails) indicates a gap in test coverage.
 *
 * The original source is never modified. Mutations run in a temporary copy.
 *
 * Run with: node scripts/mutation.mjs
 */

import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = new URL('../Renderer/', import.meta.url).pathname;

// Each mutation: { name, file, find, replace, expectCaught }.
// `find` is an exact substring; `replace` is the mutated text.
const mutations = [
  {
    name: 'source-preservation: stringify returns empty',
    file: 'src/serializer.ts',
    find: 'return doc.source;',
    replace: 'return "";',
  },
  {
    name: 'math: addition returns subtraction',
    file: 'src/math.ts',
    find: "case '+': return toNum(l) + toNum(r);",
    replace: "case '+': return toNum(l) - toNum(r);",
  },
  {
    name: 'math: multiplication returns addition',
    file: 'src/math.ts',
    find: "case '*': return toNum(l) * toNum(r);",
    replace: "case '*': return toNum(l) + toNum(r);",
  },
  {
    name: 'scheduling: FS gap removed (should break weekend test)',
    file: 'src/schedule.ts',
    find: 'candidateDays = predFinishDays + 1 + dep.lagDays;',
    replace: 'candidateDays = predFinishDays + dep.lagDays;',
  },
  {
    name: 'security: data:text/html allowed',
    file: 'src/security.ts',
    find: "if (trimmed.toLowerCase().startsWith('data:')) {",
    replace: "if (false) {",
  },
  {
    name: 'graph: orphan detection inverted',
    file: 'src/graph.ts',
    find: "if (!incoming.some((e) => e.type === 'linksTo')) orphans.push(path);",
    replace: "if (incoming.some((e) => e.type === 'linksTo')) orphans.push(path);",
  },
  {
    name: 'converter: compatible mode keeps markall key',
    file: 'src/converter.ts',
    find: "delete data['markall'];",
    replace: "/* removed */",
  },
  {
    name: 'plot: NaN points not filtered',
    file: 'src/plot.ts',
    find: 'if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;',
    replace: 'if (false) return false;',
  },
  {
    name: 'mapack: parent traversal allowed',
    file: 'src/mapack.ts',
    find: "if (parts.some((seg) => seg === '..')) return null;",
    replace: "if (false) return null;",
  },
  {
    name: 'scheduler: cycle detection disabled',
    file: 'src/schedule.ts',
    find: 'const cycles = detectCycles(tasks);',
    replace: 'const cycles = [];',
  },
];

async function runOnce(dir, mutation) {
  // Apply the mutation.
  const filePath = join(dir, mutation.file);
  let content = await readFile(filePath, 'utf-8');
  if (!content.includes(mutation.find)) {
    return { applied: false, caught: null, reason: 'find string not present' };
  }
  content = content.replace(mutation.find, mutation.replace);
  await writeFile(filePath, content, 'utf-8');

  // Build the mutated copy.
  try {
    execSync('npx tsc -p tsconfig.json', { cwd: dir, stdio: 'pipe', timeout: 30000 });
  } catch (err) {
    // A type error from the mutation counts as caught (the build caught it).
    return { applied: true, caught: true, reason: 'typecheck failed' };
  }

  // Run the test suite.
  try {
    const out = execSync('node --test tests/*.test.ts 2>&1', {
      cwd: dir,
      stdio: 'pipe',
      timeout: 60000,
      encoding: 'utf-8',
    });
    const failMatch = out.match(/^ℹ fail\s+(\d+)/m);
    const fails = failMatch ? parseInt(failMatch[1], 10) : 0;
    return { applied: true, caught: fails > 0, reason: `${fails} test(s) failed` };
  } catch (err) {
    // Test runner exited non-zero => a test failed => mutation caught.
    const out = (err.stdout ?? '').toString();
    const failMatch = out.match(/^ℹ fail\s+(\d+)/m);
    const fails = failMatch ? parseInt(failMatch[1], 10) : 1;
    return { applied: true, caught: true, reason: `${fails} test(s) failed` };
  }
}

async function main() {
  let killed = 0;
  let survived = 0;
  let notApplied = 0;

  for (const mutation of mutations) {
    const dir = await mkdtemp(join(tmpdir(), 'mutation-'));
    try {
      await cp(ROOT, dir, { recursive: true });
      // Copy node_modules and dist so the build is fast.
      const result = await runOnce(dir, mutation);
      if (!result.applied) {
        notApplied += 1;
        console.log(`SKIP  ${mutation.name}: ${result.reason}`);
      } else if (result.caught) {
        killed += 1;
        console.log(`KILL  ${mutation.name} (${result.reason})`);
      } else {
        survived += 1;
        console.log(`ALIVE ${mutation.name} — test suite did NOT catch this mutation`);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  console.log(`\nMutation summary: ${killed} killed, ${survived} survived, ${notApplied} not applied`);
  if (survived > 0) {
    console.error(`${survived} mutation(s) survived — test coverage gap detected.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Mutation harness crashed:', err);
  process.exit(1);
});
