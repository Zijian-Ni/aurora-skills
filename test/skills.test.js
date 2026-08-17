import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EXPECTED_SKILLS,
  checkAll,
  listSkillFiles,
  resolveDistilleryCli,
} from '../scripts/check-skills.js';

describe('AS-1 skills (skill-distillery lint + scan)', () => {
  it('ships exactly the five named skills', () => {
    const names = listSkillFiles().map((f) => f.name);
    assert.deepEqual(names, [...EXPECTED_SKILLS].sort());
  });

  it('resolves the suite linter instead of reimplementing it', () => {
    const cli = resolveDistilleryCli();
    assert.ok(
      cli,
      'skill-distillery CLI not found. Clone Zijian-Ni/skill-distillery as a sibling, or set SKILL_DISTILLERY_CLI.',
    );
  });

  it('lint score >= 90 with zero errors, and scan exits 0, for every skill', () => {
    const report = checkAll();
    assert.ok(!report.error, report.error);
    assert.equal(report.results.length, 5);
    const failures = [];
    for (const r of report.results) {
      if (r.lintScore == null || r.lintScore < 90 || r.lintStatus !== 0) {
        failures.push(`${r.name} lint score=${r.lintScore} status=${r.lintStatus}\n${r.lintOutput}`);
      }
      if (r.scanStatus !== 0) {
        failures.push(`${r.name} scan exit=${r.scanStatus}\n${r.scanOutput}`);
      }
    }
    assert.equal(failures.length, 0, failures.join('\n\n'));
  });
});
