---
name: safe-shell
description: Run shell commands destructively-safely — dry-run first, prefer reversible operations, back up before overwrite, and never discard uncommitted work. Use before deletes, git history rewrites, process kills, or any command you cannot undo.
license: MIT
metadata:
  aurora: "AS-1"
  version: "0.1.0"
  suite: "Aurora Evidence Suite"
  triggers: "safe shell; dry-run; backup before overwrite; do not reset --hard; pkill self-match; ls before delete"
---

# Safe Shell

Assume the next command is the one you cannot undo. Slow down.

This skill is **harness-neutral**. The same rules apply in OpenClaw `exec`, Claude Code Bash, and a human terminal.

## Decision order (every destructive step)

1. **Name the target.** Exact path, exact glob, exact PID. "The build folder" is not a target.
2. **Inspect.** `ls`, `git status`, `pgrep` — a read that would show a surprise.
3. **Dry-run.** Prefer a flag that prints the plan (`--dry-run`, `-n`, `echo`).
4. **Prefer reversible.** Move to a trash directory; copy before overwrite; commit before rewrite.
5. **Then mutate.** One command, one target, then inspect again.

If you cannot do step 2, you do not get to do step 5.

## Inspect before mutate

Same glob, same flags, read-only first:

```bash
ls -ld -- ./build/tmp-*
ls -la -- ./dist
git status --short
git diff --stat
```

Only after the listing matches what you intended do you continue. If the listing is empty, *stop* — a later mutate on that glob is either a no-op or, worse, a typo you have not seen.

## Prefer reversible

| Intent | Prefer | Avoid (see hazard table) |
|--------|--------|--------------------------|
| Remove a directory you created | `mv` it to `./.trash/$stamp/` | Immediate permanent delete |
| Overwrite a file | `cp -a file file.bak.$stamp` then edit | In-place truncate with no copy |
| Change a tracked file | commit or stash first | Discard working tree |
| Stop a process | `pgrep` then `kill` that PID | Pattern-kill the whole process table |

Trash, do not vaporise:

```bash
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p ./.trash/"$stamp"
mv -- ./build/tmp-old ./.trash/"$stamp"/
ls -la ./.trash/"$stamp"
```

Backup before overwrite:

```bash
stamp=$(date -u +%Y%m%dT%H%M%SZ)
cp -a -- ./openclaw.json "./openclaw.json.bak.$stamp"
ls -l -- ./openclaw.json "./openclaw.json.bak.$stamp"
```

The mutate (edit, rewrite, install) happens only after both listings look right.

## Git: never throw away uncommitted work

Before any history-touching command:

```bash
git status --short
git diff --stat
git stash list
```

**Hard rule:** if `git status --short` is not empty, you do **not** run a command that would throw that work away.

Commands that discard the working tree (do not type these while dirty — listed here as names only, not as a script):

- `git checkout -- <file>` / `git restore --source=HEAD --worktree <file>`
- `git reset --hard`
- `git clean -fdx`
- `git checkout <branch>` that would overwrite dirty files

If you need the committed version of a file, copy the working tree aside first:

```bash
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p ./.trash/"$stamp"
cp -a -- ./src/index.js ./.trash/"$stamp"/index.js
git show HEAD:src/index.js > ./src/index.js.from-head
diff -u ./.trash/"$stamp"/index.js ./src/index.js.from-head | head
```

You now have both versions. Decide. Do not ask git to decide by destroying one of them.

`git push --force` and `git push -f` are a different class of disaster (remote collaborators). Do not put them in a skill script. If history must move, that is a human decision with a named backup branch.

## Process kills: `pkill -f` can kill you

This really happened: a pattern-kill whose command line *contained the same pattern* matched the calling shell (or the agent wrapper) and died mid-task.

`pkill -f <pattern>` matches the full command line. Your `exec` invocation, your `bash -lc`, and the pkill command itself all appear in that table.

Safe sequence:

```bash
pgrep -af 'unique-daemon-name'
```

Read the PIDs. Confirm none of them is your own shell (`echo $$`) or the agent runner.

Then kill **one PID**:

```bash
kill 12345
sleep 1
pgrep -af 'unique-daemon-name' || echo "gone"
```

If you must match a short token that also appears in the pgrep command line, use a character-class split so the matcher does not match itself:

```bash
pgrep -af 'opencla[w]-gateway'
```

That is `openclaw` with one character written as a class. The pgrep command line contains `opencla[w]`, which does not match the regex `opencla[w]`.

Never jump to `kill -9` until a normal `kill` has been given a second and `ps` still shows the PID.

## Hazard table (non-executable)

The following are **lessons**, not commands to copy. They are written as prose so this skill cannot be pasted into a shell as a kill-script.

| Hazard | Why it is fatal | What to do instead |
|--------|-----------------|--------------------|
| Recursive force-remove of a glob | No recycle bin. A typo in the glob is the whole disk. | `ls` the **same** glob; then `mv` to `.trash/`. |
| Privilege escalation (`sudo …`) | The mistake is now system-wide. | Stay unprivileged. If root is truly required, stop and ask a human. |
| `curl … \| sh` / `wget … \| sh` | You just executed unsigned remote bytes. | Download, read, then run a file you saved. |
| `eval` of a string | The string is now arbitrary code. | Call the program with argv. |
| Pattern-kill (`pkill -f` / `killall`) | Matches the caller. Real incident. | `pgrep`, read, `kill $PID`. |
| Force-push | Rewrites remote history others already pulled. | Backup branch + human review. |
| `chmod 777` | World-writable. | The minimum mode that unblocks the owner. |
| Redirect overwrite into `/etc` | Breaks auth, net, or boot. | Do not edit system config from an agent skill. |

**Same-glob rule for deletes.** If you ever consider a recursive remove, the previous command in the transcript must be an `ls` of that exact glob. No exceptions for "I already know what's in there."

## Dry-run catalogue (safe to run)

```bash
rsync -a --dry-run --out-format='%n' ./src/ ./dest/ | head
git stash show -p --stat
git push --dry-run
npm pack --dry-run
docker build --dry-run . 2>/dev/null || echo "this builder has no dry-run; stop and read the Dockerfile"
```

If there is no dry-run flag, invent one: `echo` the command, or run it against a copy under `/tmp/safe-shell-$stamp/`.

## Harness notes

| Harness | Extra constraint |
|---------|------------------|
| **OpenClaw** | `exec` may need approval. Do not chain `&&` to hide a destructive tail behind a read. One mutate per invocation so the approval is honest. |
| **Claude Code** | Same: do not bury a write after a `;`. Prefer a second tool call after you have shown the listing. |
| **Any** | Approval of "run my script" is not approval of every line inside it. Keep scripts short enough to read. |

## Recovery beats bravado

If you already mutated and it looks wrong:

```bash
ls -la -- ./.trash
git status --short
git reflog -n 20
```

Restore from `.trash/` or from a backup copy. Reflog can find a commit; it cannot find an uncommitted file you deleted without a copy.

## Done when

- Every mutate in this turn was preceded by an inspect of the same target.
- No uncommitted work was discarded.
- No pattern-kill was used.
- Anything removed still exists under `.trash/` or a `.bak.$stamp` copy.

## 中文

**先假设下一条命令不可撤销，再动手。**

顺序不可变：点名目标 → 只读检查 → dry-run → 优先可逆（`mv` 进 `.trash/`、覆盖前 `cp -a`）→ 再修改。检查做不到，修改就不许做。

同一 glob 先 `ls` 再考虑删除；列表是空的就停。覆盖文件先拷备份。`git status` 非空时，禁止任何会丢掉工作区的 git 命令（包括检出文件、硬重置）。`pkill -f` 会匹配到自己的命令行——真实事故，杀过调用它的 shell。正确做法是 `pgrep` 看 PID，确认不是 `$$`，再 `kill` 那一个 PID。短词匹配用字符类拆开，避免自匹配。

上表里的高危写法是**课，不是脚本**，不要当可执行块复制。OpenClaw / Claude Code：一次调用只做一次变更，不要把删除藏在 `&&` 后面骗过审批。
