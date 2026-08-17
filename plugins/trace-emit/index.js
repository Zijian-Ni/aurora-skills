/**
 * OpenClaw sidecar: write Aurora JSONL traces and nothing else.
 *
 * HARD CONSTRAINT (blueprint, non-negotiable):
 *   This plugin must NEVER inject text into the prompt or otherwise alter
 *   model input. It is a pure observer. A previous "active memory" experiment
 *   degraded output quality precisely by injecting context. That must not
 *   happen again.
 *
 * How this file makes injection unrepresentable:
 *   1. Only observation-only hooks from the OpenClaw hook catalog are
 *      registered (see ALLOWED_HOOKS). Decision / prompt-mutating hooks are
 *      not imported, not listed, not registered.
 *   2. Every handler is wrapped in `observe()`, which discards any return
 *      value. Even a future edit that `return { prependContext: ... }` is
 *      dropped on the floor.
 *   3. The write path (`lib/emit.js`) has no API that can reach the model.
 *
 * Real hook names (verified against openclaw/docs/plugins/hooks.md):
 *   observation-only used here:
 *     after_tool_call, agent_end,
 *     model_call_started, model_call_ended,
 *     session_start, session_end,
 *     subagent_spawned, subagent_ended,
 *     gateway_start
 *   prompt-mutating / decision hooks we deliberately do NOT register:
 *     before_prompt_build, agent_turn_prepare, before_agent_start,
 *     heartbeat_prompt_contribution, before_agent_run, before_agent_reply,
 *     before_agent_finalize, before_model_resolve, llm_input,
 *     before_tool_call, tool_result_persist, before_message_write
 */

import { definePluginEntry } from 'openclaw/plugin-sdk/plugin-entry';
import { createWriter } from './lib/emit.js';
import { ALLOWED_HOOKS, observe } from './lib/observe.js';

export { ALLOWED_HOOKS, FORBIDDEN_HOOKS, observe } from './lib/observe.js';

function pickAgent(event, fallback) {
  return (
    event?.ctx?.agentId ||
    event?.context?.agentId ||
    event?.agentId ||
    fallback
  );
}

function asStatus(value) {
  if (value === 'ok' || value === 'error') return value;
  if (value === true) return 'ok';
  if (value === false) return 'error';
  if (typeof value === 'string' && /fail|error|timeout|killed/i.test(value)) {
    return 'error';
  }
  return undefined;
}

export default definePluginEntry({
  id: 'trace-emit',
  name: 'Trace Emit',
  description:
    'Write-only Aurora JSONL traces for Traceboard. Never injects prompt text.',
  register(api) {
    const pluginConfig = api?.pluginConfig || api?.config || {};
    const writer = createWriter(pluginConfig);

    const write = (partial, event) => {
      writer.write({
        agent: pickAgent(event, writer.agent),
        ...partial,
        raw: {
          hook: partial.hook,
          // Metadata only — never prompt/response bodies.
          runId: event?.runId || event?.ctx?.runId || event?.context?.runId,
          sessionKey:
            event?.sessionKey ||
            event?.ctx?.sessionKey ||
            event?.context?.sessionKey,
          toolName: event?.toolName,
          provider: event?.provider,
          model: event?.model,
          durationMs: event?.durationMs,
          outcome: event?.outcome,
          reason: event?.reason,
        },
      });
    };

    api.on(
      'gateway_start',
      observe(() => {
        write({ type: 'note', name: 'gateway_start', hook: 'gateway_start', message: 'gateway started' }, {});
      }),
    );

    api.on(
      'session_start',
      observe((event) => {
        write(
          {
            type: 'phase_start',
            phase: 'session',
            name: 'session',
            hook: 'session_start',
            message: event?.reason ? `session start (${event.reason})` : 'session start',
          },
          event,
        );
      }),
    );

    api.on(
      'session_end',
      observe((event) => {
        write(
          {
            type: 'phase_end',
            phase: 'session',
            name: 'session',
            hook: 'session_end',
            message: event?.reason ? `session end (${event.reason})` : 'session end',
          },
          event,
        );
      }),
    );

    api.on(
      'model_call_started',
      observe((event) => {
        write(
          {
            type: 'llm_call',
            name: event?.model || event?.provider || 'model',
            hook: 'model_call_started',
            message: 'model call started',
          },
          event,
        );
      }),
    );

    api.on(
      'model_call_ended',
      observe((event) => {
        write(
          {
            type: 'llm_call',
            name: event?.model || event?.provider || 'model',
            hook: 'model_call_ended',
            message: 'model call ended',
            status: asStatus(event?.outcome) || 'ok',
            durationMs: event?.durationMs,
          },
          event,
        );
      }),
    );

    api.on(
      'after_tool_call',
      observe((event) => {
        const err = event?.error || event?.ok === false;
        write(
          {
            type: 'tool_result',
            name: event?.toolName || 'tool',
            hook: 'after_tool_call',
            message: err ? 'tool error' : 'tool result',
            status: err ? 'error' : 'ok',
            durationMs: event?.durationMs,
          },
          event,
        );
      }),
    );

    api.on(
      'agent_end',
      observe((event) => {
        write(
          {
            type: 'agent_result',
            name: 'agent',
            hook: 'agent_end',
            message: 'agent end',
            status: event?.success === false ? 'error' : 'ok',
            durationMs: event?.durationMs,
          },
          event,
        );
      }),
    );

    api.on(
      'subagent_spawned',
      observe((event) => {
        write(
          {
            type: 'agent_call',
            name: event?.resolvedModel || 'subagent',
            hook: 'subagent_spawned',
            message: 'subagent spawned',
          },
          event,
        );
      }),
    );

    api.on(
      'subagent_ended',
      observe((event) => {
        write(
          {
            type: 'agent_result',
            name: event?.targetKind || 'subagent',
            hook: 'subagent_ended',
            message: event?.outcome ? `subagent ended (${event.outcome})` : 'subagent ended',
            status: asStatus(event?.outcome) || 'ok',
          },
          event,
        );
      }),
    );
  },
});
