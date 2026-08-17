# trace-emit

> **Write JSONL trace events and nothing else.**

OpenClaw sidecar plugin for the [Aurora Evidence Suite](https://github.com/Zijian-Ni/aurora-evidence-suite). Emits Aurora-schema events that [Traceboard](https://github.com/Zijian-Ni/traceboard) can open directly.

**MIT · CN/EN · zero telemetry · local-first.**

---

## Never injects prompt text

This plugin is a **pure observer**. It must **never inject text into the prompt or otherwise alter model input**.

A previous "active memory" experiment degraded output quality *precisely by injecting context*. That class of bug is not welcome here.

How the code makes injection unrepresentable:

1. Only **observation-only** OpenClaw hooks are registered (`after_tool_call`, `agent_end`, `model_call_*`, `session_*`, `subagent_*`, `gateway_start`). Prompt-mutating and decision hooks (`before_prompt_build`, `agent_turn_prepare`, `before_agent_start`, `heartbeat_prompt_contribution`, `before_agent_run`, `llm_input`, `before_tool_call`, …) are not registered.
2. Every handler is wrapped in `observe()`, which **discards the return value**. A future `return { prependContext: "…" }` does nothing.
3. `lib/emit.js` can only append a redacted line to a file. It has no path back to the model.

`model_call_started` / `model_call_ended` are used on purpose: the OpenClaw docs state they carry sanitized metadata (timing, outcome, hashed request ids) and **no prompt or response content**.

---

## Event shape

Each line is one Aurora event (see `@aurora-suite/trace-kit`):

```json
{"ts":"2026-08-17T21:00:00.000Z","type":"tool_result","agent":"openclaw","name":"exec","message":"tool result","status":"ok","durationMs":12,"raw":{}}
```

`type` ∈ `phase_start | phase_end | agent_call | agent_result | tool_call | tool_result | llm_call | error | note`.

Every line is passed through `redact` (API keys, tokens, home paths, emails, IPs) **before** it hits disk.

---

## Install (OpenClaw)

This plugin is **OpenClaw-specific**. Other harnesses should write the same JSONL themselves (or skip it).

```bash
# load from a local checkout
openclaw plugins install /path/to/aurora-skills/plugins/trace-emit
```

Then enable and point at a file:

```json5
{
  plugins: {
    entries: {
      "trace-emit": {
        enabled: true,
        config: {
          path: "/var/lib/openclaw/traces/aurora.jsonl",
          agent: "openclaw"
        }
      }
    }
  }
}
```

Or set `AURORA_TRACE_PATH`. Default relative path: `traces/aurora.jsonl`.

Open the file in Traceboard (drag and drop). Nothing is uploaded.

---

## 中文

**只写轨迹，不改提示词。**

这是一个纯观察者插件：把 OpenClaw 的生命周期钩子写成 Aurora JSONL，给 Traceboard 回放。它**绝不能**向模型提示词注入任何文本，也不能改模型输入。上一次「主动记忆」实验就是因为往上下文里塞东西把输出质量做坏了，这个错误不许重演。

代码上让注入变得无法表达：只注册观察类钩子；`observe()` 丢掉一切返回值；`lib/emit.js` 只能往本地文件追加一行脱敏后的 JSON。

写盘前走 `redact`（密钥、家目录、邮箱、IP）。零遥测，文件不出机。
