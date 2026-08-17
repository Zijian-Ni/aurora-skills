/**
 * Write-only Aurora JSONL emitter.
 *
 * This module has no knowledge of prompts, system messages, or hook return
 * values. It can only append a redacted line to a file. That is deliberate:
 * a previous "active memory" experiment degraded output quality by injecting
 * context. Injection is not a feature we forgot — it is not representable here.
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { redactEvent } from './redact.js';
import { normalizeEvent } from './schema.js';

export const DEFAULT_RELATIVE_PATH = 'traces/aurora.jsonl';

/**
 * @param {object} [cfg]
 * @param {string} [cfg.path]
 * @param {string} [cfg.agent]
 * @returns {{ path: string, agent: string, write: (partial: object) => boolean }}
 */
export function createWriter(cfg = {}) {
  const path = resolve(
    typeof cfg.path === 'string' && cfg.path.trim()
      ? cfg.path
      : process.env.AURORA_TRACE_PATH || DEFAULT_RELATIVE_PATH,
  );
  const agent =
    typeof cfg.agent === 'string' && cfg.agent.trim()
      ? cfg.agent.trim()
      : 'openclaw';

  function write(partial) {
    try {
      const normalized = normalizeEvent({ agent, ...partial });
      const { event } = redactEvent(normalized);
      mkdirSync(dirname(path), { recursive: true });
      appendFileSync(path, `${JSON.stringify(event)}\n`, 'utf8');
      return true;
    } catch {
      // Observability must never take down a turn. Swallow disk/serialize errors.
      return false;
    }
  }

  return { path, agent, write };
}

/** Convenience for tests and non-OpenClaw callers. */
export function emit(partial, cfg) {
  return createWriter(cfg).write(partial);
}
