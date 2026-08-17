---
name: ledger-discipline
description: Record a self-modification in Evolution Ledger with a hypothesis before the change, a measured metric after, and a rollback point. Use when editing your own prompt, skill, config, or any experiment you might want to undo or audit later.
license: MIT
metadata:
  aurora: "AS-1"
  version: "0.1.0"
  suite: "Aurora Evidence Suite"
  triggers: "evolution ledger; hypothesis before change; measured metric; rollback point; self-modification"
---

# Ledger Discipline

If you cannot name the metric, you are not experimenting, you are guessing.

Use this skill **before** you edit a file that changes how an agent thinks or acts: `SOUL.md`, `AGENTS.md`, a `SKILL.md`, gateway config, a system prompt, a heuristic, a threshold. Do not use it for typo fixes in comments or for user-project code that is not self-modification.

This skill is **harness-neutral**. The ledger file is just JSONL. OpenClaw and Claude Code differ only in *how* you append (CLI vs MCP).

## The cycle (do not skip a box)

```
hypothesis  →  change  →  measure  →  decision  →  (rollback if fail)
     ↑                                              |
     └────────────── next experiment ───────────────┘
```

| Box | You must be able to say | Not acceptable |
|-----|-------------------------|----------------|
| Hypothesis | "If I do X, metric M will move from A toward B because …" | "this might be better" |
| Change | Path + diff summary + how to restore the old bytes | "tweaked the prompt" |
| Measure | The same M, taken the same way, after the change | Vibes, "feels shorter" |
| Decision | `keep` / `revert` / `iterate`, with the numbers | Silent keep |
| Rollback | The command or copy that restores pre-change | "we can always git checkout" (see safe-shell) |

## Name the metric first

Write the hypothesis **before** you touch the file. If the metric is not named yet, stop.

Good metrics (re-derivable, same command next week):

| Kind of change | Metric | How to measure |
|----------------|--------|----------------|
| Shorten a prompt / soul file | Token count of that file | `wc -c` or the model's tokenizer; same tool before and after |
| Speed up a script | Wall time of a fixed fixture | `time` on the same input, three runs, report median |
| Cut lint noise | Lint score / error count | skill-distillery `lint` on the same path |
| Reduce incidents | Count of a named failure in N days | `rg -c` on logs with the same pattern |
| Raise test coverage | Test count and fail count | `npm test` summary line |

Bad metrics: "clarity", "nicer", "more robust", "the user will like it". Those can be *reasons* in the hypothesis prose. They cannot be the number.

**Rule:** the after-measurement must use the **same command** as the before-measurement. Changing the yardstick mid-experiment is how guesses dress up as science.

## Record, then change

Prefer [Evolution Ledger](https://github.com/Zijian-Ni/evolution-ledger). If `eledger` is on PATH:

```bash
# 1. Hypothesis (before any edit)
eledger append --type hypothesis --title "trim SOUL.md" \
  --body "If SOUL.md loses the repeated examples, tokens drop without raising follow-up questions."

# 2. Snapshot for rollback (reversible copy, not a history rewrite)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
cp -a -- ./SOUL.md "./SOUL.md.bak.$stamp"

# 3. Measure BEFORE
wc -c -- ./SOUL.md
```

Then make the edit. Then:

```bash
# 4. Measure AFTER (same command)
wc -c -- ./SOUL.md

# 5. Eval + decision
eledger cycle --hypothesis "trim SOUL.md" \
  --kind prompt --path SOUL.md \
  --before "bytes see bak" --after "bytes now" \
  --metric bytes --m-before 12000 --m-after 9000 --pass \
  --decision keep
```

Replace the numbers with what `wc` actually printed. Do not reuse last week's numbers.

Pipe form (agent-friendly):

```bash
printf '%s\n' '{"type":"eval","title":"trim SOUL.md","eval":{"metric":"bytes","before":12000,"after":9000,"passed":true}}' \
  | eledger record --json --ledger ledger.jsonl
```

If `eledger` is missing, append a JSON object per line to `ledger.jsonl` yourself with `type`, `title`, `ts`, and `eval`. Say so in the commit message. Do not pretend the hash chain exists if you hand-rolled a note.

## Rollback point

A rollback point is **bytes you can restore**, not a feeling that git will save you.

Minimum:

```bash
ls -l -- ./SOUL.md.bak."$stamp"
```

To roll back, copy the backup over the file (after measuring that the experiment failed). Then record a `rollback` entry. Never delete the failed experiment from the ledger — the whole point is that the history is append-only.

`eledger rollback <hash>` adds a compensating entry; it does not rewrite the past.

## When *not* to open a cycle

- The edit is not self-modification (user asked you to change *their* app).
- You already know the metric cannot be measured in this session (no fixture, no tokenizer). Write a `note` entry saying "skipped: no metric" instead of faking an eval.
- Heartbeat / typo / comment-only.

A skipped cycle with an honest note is discipline. A fake `passed: true` is fraud.

## Harness notes

| Harness | How to append |
|---------|----------------|
| **Claude Code** | `claude mcp add eledger -- npx eledger-mcp`, then `ledger_record` / `ledger_last_good`. **Harness-specific.** |
| **OpenClaw** | Same MCP if configured, or `exec` the CLI above. Do not inject ledger text into the system prompt. **Harness-specific.** |
| **Neither** | `ledger.jsonl` in the repo + the copy-before-edit. |

## Done when

- The hypothesis line exists in the ledger *with an earlier timestamp than the change*.
- Before and after numbers were produced by the same command.
- A backup file (or `ledger_last_good`) can restore the previous bytes.
- The decision is written down, even if it is `revert`.

## 中文

**说不出指标，就不是实验，是猜。**

改自己的提示词 / 技能 / 配置 / 阈值之前先走账本，不要改完再补故事。

闭环：假设 → 修改 → 用**同一条命令**测量 → 决定 keep/revert/iterate → 失败则回滚。假设必须在改文件之前落盘。指标必须下周还能用同一命令复算（字节数、耗时中位数、lint 分、测试失败数）。「更清晰」「用户会喜欢」可以写进假设的理由，不能当数字。

回滚点是能恢复的字节（`cp -a` 出的 `.bak.$stamp`），不是「反正有 git」。Evolution Ledger 是追加写入；`rollback` 记一笔补偿，不改写过去。测不了就写 `note: skipped`，不要伪造 `passed: true`。Claude Code 可用 eledger MCP；OpenClaw 用 CLI 或 MCP，**不要**把账本内容注入系统提示词。
