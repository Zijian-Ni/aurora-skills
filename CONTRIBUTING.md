# Contributing to aurora-skills

Thanks for helping. These files get loaded into an agent's context, so the bar is "an agent can follow this next week without improvising a hazard."

## Running tests

```bash
npm test          # node --test test/*.test.js
```

`npm test` runs skill-distillery **lint + scan** over all five skills, plus unit tests for `trace-emit`. Clone [skill-distillery](https://github.com/Zijian-Ni/skill-distillery) as a sibling and `npm run build` it, or set `SKILL_DISTILLERY_CLI` to `dist/src/cli.js`.

All tests must pass before a PR is merged. CI runs the same command on Node 20 and 22.

## The most welcome PRs

**Tighter procedures.** If you followed a skill and it skipped a step that bit you, add that step with the command a second reader would run.

**Honest scan fixes.** If `scan` flags a dangerous example, do **not** silence the scanner and do **not** weaken the rule. Move the lesson into a prose table or a non-`bash` fence (`text`) so it cannot be pasted as a script.

**Observation-only hook updates.** If OpenClaw renames a hook, update `plugins/trace-emit` and the allow/forbid lists together. Never register `before_prompt_build`, `llm_input`, or any hook that can return context for the model.

## Non-negotiables

- **Harness-neutral skills.** Label OpenClaw / Claude Code steps. Do not pretend a gateway CLI exists in Claude Code.
- **Spec fields only at the top level of frontmatter.** Required: `name`, `description`. Everything else under `metadata:` (or a spec-defined optional field such as `license`).
- **`trace-emit` writes and never injects.** No prompt hooks, no message mutation, no tools that echo into context.
- **Zero telemetry.** No analytics, no default network in the skills.
- **Bilingual.** Every skill keeps a `## 中文` section with the same facts. README too.
- **Do not reimplement lint/scan.** Call skill-distillery.

## Commit style

[Conventional Commits](https://www.conventionalcommits.org/): `feat:` `fix:` `docs:` `refactor:` `test:` `chore:`.

If your change implements a task from the suite roadmap, put the task ID in the commit body:

```
feat(skills): add evidence-pack procedure

Task: AS-1
```

## Good first issues

Look for the `good first issue` label. Translating a drifted paragraph, adding a re-verify command, or extending a redaction test are almost always a good first issue.
