#!/usr/bin/env node
/**
 * Self-policing gate: lint + scan every shipped SKILL.md with skill-distillery.
 * Do not reimplement the suite linter — fail if the CLI cannot be found.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS_DIR = join(ROOT, 'skills');
const MIN_LINT = 90;

export const EXPECTED_SKILLS = [
  'evidence-pack',
  'safe-shell',
  'ledger-discipline',
  'daily-ops-brief',
  'bilingual-release',
];

export function listSkillFiles(dir = SKILLS_DIR) {
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  return names.map((name) => ({
    name,
    path: join(dir, name, 'SKILL.md'),
  }));
}

export function resolveDistilleryCli() {
  const candidates = [
    process.env.SKILL_DISTILLERY_CLI,
    resolve(ROOT, '../skill-distillery/dist/src/cli.js'),
    resolve(ROOT, 'skill-distillery/dist/src/cli.js'),
    resolve(ROOT, 'node_modules/skill-distillery/dist/src/cli.js'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

function runCli(cli, args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    cwd: ROOT,
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    combined: `${result.stdout || ''}${result.stderr || ''}`,
  };
}

export function parseLintScore(text) {
  const m = text.match(/Quality Score:\s*(\d+)\s*\/\s*100/);
  return m ? Number(m[1]) : null;
}

export function checkAll(opts = {}) {
  const cli = opts.cli || resolveDistilleryCli();
  if (!cli) {
    return {
      ok: false,
      error:
        'skill-distillery CLI not found. Clone https://github.com/Zijian-Ni/skill-distillery next to this repo, or set SKILL_DISTILLERY_CLI.',
      results: [],
    };
  }

  const files = listSkillFiles(opts.skillsDir || SKILLS_DIR);
  const names = files.map((f) => f.name);
  const missing = EXPECTED_SKILLS.filter((n) => !names.includes(n));
  const extra = names.filter((n) => !EXPECTED_SKILLS.includes(n));
  if (missing.length || extra.length) {
    return {
      ok: false,
      error: `skill set drifted. missing=${missing.join(',') || '-'} extra=${extra.join(',') || '-'}`,
      results: [],
    };
  }

  const results = [];
  let ok = true;
  for (const file of files) {
    if (!existsSync(file.path)) {
      results.push({ name: file.name, error: `missing ${file.path}` });
      ok = false;
      continue;
    }
    const lint = runCli(cli, ['lint', file.path]);
    const scan = runCli(cli, ['scan', file.path]);
    const score = parseLintScore(lint.combined);
    const lintErrors = /Required field|❌ FAIL/.test(lint.combined) && score === 0
      ? true
      : /✖/.test(lint.combined);
    // skill-distillery: errors deduct 20 and set passed=false. Treat score null as fail.
    const lintFail = score == null || score < MIN_LINT || lint.status !== 0;
    const scanFail = scan.status !== 0;
    if (lintFail || scanFail) ok = false;
    results.push({
      name: file.name,
      path: file.path,
      lintScore: score,
      lintStatus: lint.status,
      lintOutput: lint.combined.trim(),
      scanStatus: scan.status,
      scanOutput: scan.combined.trim(),
      lintFail,
      scanFail,
      lintErrors,
    });
  }

  return { ok, cli, results };
}

function main() {
  const report = checkAll();
  if (report.error) {
    console.error(report.error);
    process.exit(1);
  }
  for (const r of report.results) {
    const lintMark = r.lintFail ? 'FAIL' : 'ok';
    const scanMark = r.scanFail ? 'FAIL' : 'ok';
    console.log(`${r.name}\tlint=${r.lintScore}/100 (${lintMark})\tscan_exit=${r.scanStatus} (${scanMark})`);
    if (r.lintFail) console.log(r.lintOutput);
    if (r.scanFail) console.log(r.scanOutput);
  }
  process.exit(report.ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
