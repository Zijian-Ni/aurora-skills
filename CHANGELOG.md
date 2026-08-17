# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-08-17

### Added

- Five harness-neutral Agent Skills: `evidence-pack`, `safe-shell`, `ledger-discipline`, `daily-ops-brief`, `bilingual-release`.
- OpenClaw sidecar `plugins/trace-emit`: write-only Aurora JSONL. Never injects prompt text. Observation-only hooks; `observe()` discards return values; `redact` before disk.
- `npm test` runs skill-distillery lint + scan over all five skills and asserts prompt-neutrality of the plugin.

### 中文

- 五个跨 harness 的 Agent Skill：`evidence-pack`、`safe-shell`、`ledger-discipline`、`daily-ops-brief`、`bilingual-release`。
- OpenClaw 旁路插件 `plugins/trace-emit`：只写 Aurora JSONL，不向提示词注入任何文本。只注册观察类钩子；`observe()` 丢弃返回值；落盘前 `redact`。
- `npm test` 用 skill-distillery 对五个技能做 lint + scan，并断言插件的提示词中立。
