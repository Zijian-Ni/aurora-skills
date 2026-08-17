---
name: daily-ops-brief
description: Assemble a short operational brief from local sources (disk, services, cron outcomes, repo state) and stay silent when nothing is wrong. Use for morning checks, heartbeats, and on-call scans — not for status theatre.
license: MIT
metadata:
  aurora: "AS-1"
  version: "0.1.0"
  suite: "Aurora Evidence Suite"
  triggers: "daily ops brief; heartbeat; say nothing if nothing is wrong; disk cron repo health"
---

# Daily Ops Brief

A brief that always talks gets ignored. Say nothing if nothing is wrong.

Use this skill for a scheduled health pass (morning, heartbeat, "is the box ok?"). Do not use it to manufacture a standup, and do not pad with "all systems nominal" paragraphs.

This skill is **harness-neutral** in *what* it checks. *How* you read cron / gateway state is labelled per harness.

## Silence rule

After collecting facts, classify each finding:

| Class | Meaning | In the brief? |
|-------|---------|----------------|
| **OK** | Within threshold, no surprise | Omit |
| **WATCH** | Elevated but not actionable today | One line, only if the reader asked for a full pass |
| **WRONG** | Over threshold, failed twice, or unexpectedly down | Yes — always |
| **UNKNOWN** | The check itself failed | Yes — "could not read X" is a finding |

If the WRONG + UNKNOWN set is empty, the entire brief is empty. In a chat harness that requires a token, emit exactly:

```text
HEARTBEAT_OK
```

and stop. No weather, no witty closer, no "nothing to report except I ran 12 checks."

## What to collect (local only)

Do not hit the public internet for this skill. Local facts only.

### 1. Disk

```bash
df -hP
```

Default thresholds (override if the host already has a documented number):

- WRONG: any real filesystem at **≥ 85%** or **< 2G** free on a disk that services write to
- WATCH: 75–84%
- Ignore tmpfs, squashfs, and `/snap` unless the reader said otherwise

Name the mount, the percent, and the free column. Do not summarise as "disk is tight."

### 2. Services you actually own

List the units / processes this host is supposed to keep up. Example shape (edit the names to *this* machine's list — do not copy a foreign list as if it were local):

```bash
systemctl --user is-active openclaw-gateway.service 2>/dev/null || true
pgrep -af 'opencla[w]-gateway' || true
```

WRONG if a **named** service is inactive and this host is expected to run it. UNKNOWN if you cannot tell. Do not invent a service catalogue.

### 3. Cron / scheduled outcomes

**OpenClaw (harness-specific):**

```bash
openclaw cron list
```

Read last status. WRONG if the same job failed **twice in a row**, or last run is older than 2× its interval. A single isolated fail is WATCH unless it is the backup / memory-index job.

**systemd / crontab (harness-neutral):**

```bash
systemctl --user list-timers --all 2>/dev/null | head
```

Plus the log file the timer is documented to write. No log + no timer = UNKNOWN, not OK.

**Claude Code / other:** if there is no scheduler you can query, skip this section and write nothing about cron. Do not say "cron looks fine" when you did not look.

### 4. Repo state (only repos this brief is responsible for)

```bash
git -C /path/to/repo status --short
git -C /path/to/repo rev-parse --short HEAD
```

WRONG: unexpected dirty tree on a repo that a nightly commit is supposed to keep clean; or detached HEAD on a production checkout.

Do not `git status` the world. One or two named repos, from a list in the host's notes.

### 5. Freshness of the brief's own inputs

If a check command exits non-zero, that check is UNKNOWN. Do not treat empty output as "healthy." (Empty `pgrep` for a service that should exist is WRONG; empty `pgrep` for an optional helper is OK.)

## Output shape (only when something is WRONG or UNKNOWN)

```markdown
# Ops 2026-08-17

- WRONG disk: /mnt/data 91% (12G free) — over 85%
- UNKNOWN cron: `openclaw cron list` exited 1
```

Rules:

- Newest / most urgent first.
- One line per finding. Link or path, not a narrative.
- No "recommended next steps" essay unless the reader asked. A disk line is already the action (free space).
- Do not include checks that were OK.

## Anti-patterns

- A 400-word heartbeat that ends with "otherwise quiet."
- Re-reporting yesterday's WRONG that the reader already acknowledged, unless it is still WRONG.
- Promoting a WATCH to WRONG because you want something to say.
- Using this skill as a news digest, weather report, or portfolio recap.

## Harness notes

| Harness | Delivery |
|---------|----------|
| **OpenClaw heartbeat** | Empty finding set → `HEARTBEAT_OK` only. Quiet hours still apply if the host defined them; a WRONG disk still ships. **Harness-specific.** |
| **Claude Code** | If invoked as a slash/skill and nothing is wrong, reply with one line: `nothing to report`. **Harness-specific.** |
| **Cron email / file** | Write the file only when non-empty. A zero-byte brief is a successful no-op. |

## Done when

- Every WRONG/UNKNOWN has a command you ran (keep it for an evidence pack if the incident grows).
- Every OK check is absent from the text.
- You did not talk to fill the silence.

## 中文

**没事就别说话。** 每天都响的简报，第二天没人看。

只查本机：磁盘、你确实该守的服务、定时任务结果、点名的仓库。不要为了写简报去上网。磁盘默认 ≥85% 或关键盘不足 2G 算 WRONG；同一 cron 连续失败两次算 WRONG；查命令自己失败算 UNKNOWN，空输出不等于健康。

WRONG + UNKNOWN 为空：聊天场景只回 `HEARTBEAT_OK`（或 `nothing to report`），一句都不要加。有问题才写简报，一行一条，先紧急，不要把通过的检查列出来，不要把 WATCH 升格成 WRONG 只为了有话可说。OpenClaw 心跳、Claude Code、cron 落盘都遵守「空就不写」。
