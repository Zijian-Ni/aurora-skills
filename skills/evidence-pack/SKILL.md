---
name: evidence-pack
description: Produce a reviewable evidence bundle at the end of a non-trivial task — claims, backing commands, a redacted trace, and exact re-verify steps. Use when a conclusion needs to survive a second reader, a later session, or ClaimTape/Traceboard review.
license: MIT
metadata:
  aurora: "AS-1"
  version: "0.1.0"
  suite: "Aurora Evidence Suite"
  triggers: "evidence pack; reviewable bundle; claims and commands; re-verify; ClaimTape; Traceboard"
---

# Evidence Pack

A conclusion without a command someone else can run is not evidence.

Use this skill at the **end** of a non-trivial task (debug, deploy, research with numbers, a "it works" claim). Skip it for greetings, one-line lookups, and anything the reader can re-run from a single command already in the reply.

This skill is **harness-neutral**. OpenClaw and Claude Code notes are labelled.

## What to produce

Create a directory (do not overwrite an existing one):

```bash
stamp=$(date -u +%Y%m%dT%H%M%SZ)
slug=<short-kebab-task>
pack="evidence/${stamp}-${slug}"
mkdir -p "$pack"
```

Required files:

| File | Purpose |
|------|---------|
| `CLAIMS.md` | Numbered claims. Each claim is one falsifiable sentence. |
| `COMMANDS.md` | One command (or a tiny pipeline) that backs each claim. Same numbers. |
| `TRACE.jsonl` | Aurora-schema events for the work, redacted. |
| `REVERIFY.md` | Exact steps a stranger runs, in order, with expected output. |
| `META.md` | Date, harness, repo, HEAD, who produced the pack, what was *not* checked. |

Optional: screenshots, logs, `git show` excerpts. Prefer text a later agent can grep.

## Core discipline

1. **Claim first, then the command.** If you cannot name the command, demote the sentence to a guess in `CLAIMS.md` under "Unchecked".
2. **Same glob / same path.** The command that *proves* a file exists must use the same path the claim names. No "similar" directories.
3. **Paste real output.** Truncate with a note (`… 12 lines omitted`), never paraphrase a passing test as "all green" without the summary line.
4. **Redact before the pack leaves the machine.** Traces contain keys and home paths.

## Cross-references

- **Traceboard** — drop `TRACE.jsonl` onto [Traceboard](https://github.com/Zijian-Ni/traceboard). Format is Aurora (`ts` + `type` + `agent`). If you used the OpenClaw `trace-emit` plugin, the file is already in this schema.
- **ClaimTape** — paste the human-facing summary as the "AI answer" and `CLAIMS.md` + command output as "evidence". Coverage is *match*, not truth. A claim with no command will show as no-evidence; that is the point.
- **trace-kit** — `parseTrace` + `redactTrace` before sharing. Never ship a raw session file.

## Collecting the trace

Prefer an existing JSONL over reconstructing from memory.

| Source | How |
|--------|-----|
| OpenClaw + `trace-emit` | Read the configured path (default `traces/aurora.jsonl`). Copy the slice for this task. **Harness-specific.** |
| Claude Code | Session file under `~/.claude/projects/<project>/<session>.jsonl`. Convert with trace-kit or leave as Claude format — Traceboard auto-detects. **Harness-specific.** |
| Neither | Hand-write Aurora events for the phases you actually ran (`phase_start` / `tool_result` / `note`). Honest and short beats a fake complete timeline. |

Redact before copy:

```bash
node -e '
  import { readFileSync, writeFileSync } from "node:fs";
  import { redact } from "<trace-kit-or-vendored>/redact.js";
  const src = readFileSync(process.argv[1], "utf8");
  writeFileSync(process.argv[2], redact(src).text);
' TRACE.raw.jsonl "$pack/TRACE.jsonl"
```

If trace-kit is not installed, at least strip `sk-` / `ghp_` / `Bearer ` / home directories by eye and say so in `META.md`.

## Writing claims

Good claim: `npm test` in this repo exits 0 on Node 20, 14/14 tests.

Bad claim: tests look fine.

Template for `CLAIMS.md`:

```markdown
# Claims

1. The skill-distillery lint score for skills/evidence-pack/SKILL.md is >= 90 and has zero errors.
2. `scan` on that file exits 0.

## Unchecked
- The live GitHub Actions badge is green right now. (Needs network; not run.)
```

Matching `COMMANDS.md`:

```markdown
# Commands

1. `cd <skill-distillery> && node dist/src/cli.js lint <repo>/skills/evidence-pack/SKILL.md`
2. `cd <skill-distillery> && node dist/src/cli.js scan <repo>/skills/evidence-pack/SKILL.md`
```

## Re-verify steps

`REVERIFY.md` is a script for a human, not a clever makefile. Each step: cwd, command, what success looks like, how long it should take.

```markdown
# Re-verify

cwd: /path/to/repo (the commit recorded in META.md)

1. node --version   # expect v20.x or v22.x
2. npm test         # expect exit 0; paste the tap summary
3. <claim-specific commands, same numbers as CLAIMS.md>
```

If a step needs credentials, write `BLOCKED: needs $FOO` instead of inventing a workaround.

## When *not* to pack

- The whole task was one read-only command and that command is already in the chat.
- You are in a heartbeat / cron / "say nothing if nothing is wrong" path.
- The user asked for a draft, not a conclusion.

## Done when

- Every non-unchecked claim has a command.
- `TRACE.jsonl` is redacted (or `META.md` says there was no trace).
- A second person can follow `REVERIFY.md` without asking you anything except secrets.

## 中文

**没有别人能复跑的命令，就不是证据。**

非平凡任务结束时打包，不要只在对话里说「测过了」。

必做目录：`evidence/<UTC时间>-<短横线标题>/`，内含 `CLAIMS.md`（可证伪的编号断言）、`COMMANDS.md`（同一编号的复跑命令）、`TRACE.jsonl`（脱敏后的 Aurora 事件）、`REVERIFY.md`（陌生人按顺序执行的步骤和预期输出）、`META.md`（日期、harness、仓库、HEAD、未检查项）。

纪律：先写断言再写命令；命令里的路径必须和断言一致；贴真实输出而不是「都绿了」；离机前脱敏。Traceboard 直接读 `TRACE.jsonl`；ClaimTape 用结论当「AI 回答」、用命令输出当「证据」——覆盖率是匹配度，不是真值。OpenClaw 可从 `trace-emit` 的 JSONL 切片；Claude Code 可用 `~/.claude/projects/...jsonl`。两者都没有就手写你真正跑过的阶段，短而诚实，不要伪造时间线。需要密钥的步骤写成 `BLOCKED`，不要绕过去。
