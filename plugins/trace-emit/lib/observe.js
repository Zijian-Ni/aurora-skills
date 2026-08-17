/**
 * Observation wrapper — the last line of defence against prompt injection.
 *
 * Any return value is discarded. Plugin hooks that mutate the prompt do so
 * by returning `{ prependContext | appendContext | systemPrompt | ... }`.
 * A handler that cannot return anything cannot inject.
 */

/** Observation-only OpenClaw hooks. Keep in lockstep with index.js register() calls. */
export const ALLOWED_HOOKS = Object.freeze([
  'after_tool_call',
  'agent_end',
  'model_call_started',
  'model_call_ended',
  'session_start',
  'session_end',
  'subagent_spawned',
  'subagent_ended',
  'gateway_start',
]);

/**
 * Prompt-mutating / decision hooks from openclaw/docs/plugins/hooks.md.
 * Listed so tests can prove we never register them.
 */
export const FORBIDDEN_HOOKS = Object.freeze([
  'before_prompt_build',
  'agent_turn_prepare',
  'before_agent_start',
  'heartbeat_prompt_contribution',
  'before_agent_run',
  'before_agent_reply',
  'before_agent_finalize',
  'before_model_resolve',
  'llm_input',
  'before_tool_call',
  'tool_result_persist',
  'before_message_write',
  'enqueueNextTurnInjection',
  'registerSessionExtension',
]);

/**
 * Run a side effect and always return `undefined`.
 * @template {(...args: unknown[]) => unknown} F
 * @param {F} fn
 */
export function observe(fn) {
  return (...args) => {
    try {
      fn(...args);
    } catch {
      // Hook failures must not change the turn.
    }
    return undefined;
  };
}
