/**
 * Aurora event types — keep in lockstep with @aurora-suite/trace-kit.
 * Source of truth: https://github.com/Zijian-Ni/trace-kit (src/schema.js)
 */

export const EVENT_TYPES = Object.freeze([
  'phase_start',
  'phase_end',
  'agent_call',
  'agent_result',
  'tool_call',
  'tool_result',
  'llm_call',
  'error',
  'note',
]);

const TYPE_SET = new Set(EVENT_TYPES);

export function isEventType(v) {
  return typeof v === 'string' && TYPE_SET.has(v);
}

/**
 * Build a minimal Aurora event. `raw` is always set so Traceboard can
 * open a detail drawer; callers should already have redacted it.
 */
export function normalizeEvent(partial) {
  const type = isEventType(partial?.type) ? partial.type : 'note';
  const ts =
    typeof partial?.ts === 'string' && partial.ts
      ? partial.ts
      : new Date().toISOString();
  const agent =
    typeof partial?.agent === 'string' && partial.agent.trim()
      ? partial.agent.trim()
      : 'default';
  const event = { ts, type, agent, raw: partial?.raw ?? partial ?? null };
  if (typeof partial?.phase === 'string') event.phase = partial.phase;
  if (typeof partial?.name === 'string') event.name = partial.name;
  if (typeof partial?.message === 'string') event.message = partial.message;
  if (partial?.status === 'ok' || partial?.status === 'error') {
    event.status = partial.status;
  }
  if (typeof partial?.durationMs === 'number' && partial.durationMs >= 0) {
    event.durationMs = partial.durationMs;
  }
  return event;
}
