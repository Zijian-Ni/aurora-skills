---
name: bilingual-release
description: Ship a release whose English and 中文 docs actually match — changelog, README, and release notes — and re-derive every quoted count and version from source instead of copying last release. Use at tag time or when cutting notes for Aurora-style CN/EN repos.
license: MIT
metadata:
  aurora: "AS-1"
  version: "0.1.0"
  suite: "Aurora Evidence Suite"
  triggers: "bilingual release; changelog EN CN; README both languages; versions must match; do not copy last release numbers"
---

# Bilingual Release

Hardcoded numbers in docs drift. Re-derive them from the source at release time. Never copy them from the previous release.

Use this skill when cutting a version (`v0.1.0` and up): changelog, README, GitHub release body. Skip it for a docs-only typo on one language if you immediately fix the other in the same commit.

This skill is **harness-neutral**. `gh release` is optional and labelled.

## What "match" means

English and 中文 must agree on:

| Surface | Must agree |
|---------|------------|
| Version | The same semver, including pre-release suffix |
| Date | The same calendar day (timezone stated once, usually UTC) |
| Counts | Test count, skill count, fixture count, file count — same integers |
| Commands | Same flags, same package names, same default paths |
| Promises | MIT, zero telemetry, local-first — not quietly dropped in one language |
| Limitations | If EN says "does not decide truth", 中文 must say it too |

Tone may differ (中文 can be tighter). Facts may not.

## Re-derive numbers (do this first)

Do not open last week's `CHANGELOG.md` and copy "27 tests". Run the source.

```bash
# Version the package claims
node -p "require('./package.json').version"

# Tests this tag will actually run (Node 20: pass the glob yourself)
node --test test/*.test.js
```

Count from the tree, not from memory:

```bash
# Skills shipped
find skills -name SKILL.md | wc -l

# Plugin entry files
find plugins -name index.js | wc -l

# Test files
ls test/*.test.js | wc -l
```

Paste those integers into **both** language sections in the same edit. If a number cannot be re-derived (e.g. "users"), it does not belong in the release notes.

README badges and hero counts are numbers too. Update them from the same shell output, or delete the count.

## Changelog shape

Keep [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) headings. Each version gets **EN then 中文**, or two clearly marked blocks. Do not ship EN-only Added/Fixed and a 中文 paragraph that mentions a different feature.

```markdown
## [0.1.0] — 2026-08-17

### Added
- Five Agent Skills and a write-only OpenClaw `trace-emit` plugin.

### 中文
- 五个 Agent Skill，以及只写 JSONL 的 OpenClaw `trace-emit` 插件。
```

Every EN bullet has a 中文 sibling in the same release. If you cannot translate a bullet faithfully, the bullet is not ready.

## README sections

Walk the README with a two-column checklist (write it in the PR, then delete):

1. Hero one-liner
2. What each skill / package is
3. Install (Claude Code **and** OpenClaw if both are claimed)
4. Guarantees (MIT · bilingual · zero telemetry · local-first)
5. Limitation / honesty paragraph
6. Counts and versions

If the README has a `## 中文` (or interleaved 中文), every item above exists on both sides. A 中文 section that only says "见上文" is a fail unless the EN section is under ~15 lines.

## Release notes (GitHub)

Draft locally first:

```bash
# Confirm you are on the commit you intend to tag
git rev-parse --short HEAD
git status --short
```

Body template (both languages, same numbers):

```markdown
## aurora-skills 0.1.0

Five harness-neutral Agent Skills + one write-only OpenClaw trace plugin.

- Skills: evidence-pack, safe-shell, ledger-discipline, daily-ops-brief, bilingual-release
- Plugin: plugins/trace-emit (never injects prompt text)
- Tests: <N from node --test>
- License: MIT

## 中文

五个跨 harness 的 Agent Skill + 一个只写轨迹的 OpenClaw 插件。

- 技能：……（同一份名单）
- 插件：plugins/trace-emit（不向提示词注入任何文本）
- 测试：<同一个 N>
- 许可：MIT
```

**Optional, harness-adjacent:** creating the GitHub release is a human/CI step (`gh release create`). Do not put publish credentials in the skill. Do not add a force-push or npm-publish recipe here.

## Cross-check script (run before you tag)

```bash
node --test test/*.test.js
node -p "require('./package.json').version"
```

Then visually diff the version string in:

- `package.json`
- `CHANGELOG.md` latest heading (EN + 中文)
- README hero / 中文 hero if they quote a version
- Git tag you are about to create (`v` + the same semver)

If any one disagrees, stop. Do not tag.

A cheap extra: search both languages for leftover previous-version strings.

```bash
# Replace 0.0.0 with the version you are leaving
rg -n "0\\.0\\.0" README.md CHANGELOG.md skills plugins || true
```

## Common drift (caught for real in this suite)

- EN says "five skills", 中文 still says four after a late add.
- Test count copied from the last changelog after two tests were added.
- Install path updated in EN (`plugins/trace-emit`) and left as a workspace path in 中文.
- Limitation present only in EN ("never injects prompt text") — the more important language for the local operator may be 中文.

## Done when

- Every integer in the notes was printed by a command in this session.
- EN and 中文 name the same artifacts and the same version.
- `package.json`, changelog heading, and tag name match.
- You did not copy a count from the previous release.

## 中文

**文档里写死的数字会漂。发版时从源码重算，绝不从上一版changelog抄。**

「一致」指：同一 semver、同一日期、同一批计数、同一条命令、同一组承诺和限制。语气可以不同，事实不能不同。

先跑 `node --test test/*.test.js`、`node -p "require('./package.json').version"`、`find skills -name SKILL.md | wc -l`，把打印出来的整数同时写进英文和中文。不能复算的数字（比如「用户数」）不要出现在发行说明里。

Changelog 每个版本都要有成对的 EN / 中文条目。README 的英雄句、安装、保证、限制、计数，两边都要有；中文不能只写「见上文」（除非英文本身很短）。GitHub Release 正文同样双语、同一数字。`package.json`、changelog 标题、即将打的 tag 不一致就停，不要打 tag。
