import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createWriter } from '../plugins/trace-emit/lib/emit.js';
import { observe, ALLOWED_HOOKS, FORBIDDEN_HOOKS } from '../plugins/trace-emit/lib/observe.js';
import { redact } from '../plugins/trace-emit/lib/redact.js';
import { EVENT_TYPES, isEventType, normalizeEvent } from '../plugins/trace-emit/lib/schema.js';

const INDEX = fileURLToPath(new URL('../plugins/trace-emit/index.js', import.meta.url));

/** Drop block and line comments so source assertions only see real code. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

describe('trace-emit is write-only / prompt-neutral', () => {
  it('observe() always returns undefined, even if the handler tries to inject', () => {
    const wrapped = observe(() => ({
      prependContext: 'INJECTED INTO PROMPT',
      appendContext: 'also injected',
      systemPrompt: 'replace the soul',
    }));
    assert.equal(wrapped({}), undefined);
  });

  it('observe() swallows handler throws so a trace bug cannot change the turn', () => {
    const wrapped = observe(() => {
      throw new Error('disk full');
    });
    assert.equal(wrapped(), undefined);
  });

  it('does not register prompt-mutating hooks', () => {
    // Check executable code only. The file documents, in comments, exactly
    // which prompt-mutating hooks it refuses to register -- that prose is the
    // point of the guarantee, so it must not trip the guard that enforces it.
    const src = stripComments(readFileSync(INDEX, 'utf8'));
    for (const hook of FORBIDDEN_HOOKS) {
      const asOn = new RegExp(`api\\.on\\(\\s*['"]${hook}['"]`);
      assert.equal(asOn.test(src), false, `must not api.on('${hook}')`);
    }
    assert.equal(src.includes('prependContext'), false);
    assert.equal(src.includes('appendContext'), false);
    assert.equal(src.includes('enqueueNextTurnInjection'), false);
    assert.equal(src.includes('before_prompt_build'), false);
    assert.equal(src.includes('llm_input'), false);
  });

  it('registers only the documented observation-only hook set', () => {
    const src = readFileSync(INDEX, 'utf8');
    for (const hook of ALLOWED_HOOKS) {
      assert.match(src, new RegExp(`api\\.on\\(\\s*['"]${hook}['"]`));
    }
    const ons = [...src.matchAll(/api\.on\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const name of ons) {
      assert.equal(ALLOWED_HOOKS.includes(name), true, `unexpected hook ${name}`);
    }
  });
});

describe('trace-emit schema + redact + write', () => {
  it('accepts the Aurora type enum and defaults unknown types to note', () => {
    for (const t of EVENT_TYPES) assert.equal(isEventType(t), true);
    assert.equal(isEventType('before_prompt_build'), false);
    assert.equal(normalizeEvent({ type: 'nope' }).type, 'note');
  });

  it('redacts keys and home paths before a caller could share the line', () => {
    const { text, hits } = redact(
      'export KEY=sk-ant-api03-abcdefghijklmnop token=ghp_abcdefghijklmnopqrstuvwxyz012345 /home/alice/secret',
    );
    assert.ok(hits >= 2);
    assert.equal(text.includes('sk-ant'), false);
    assert.equal(text.includes('ghp_'), false);
    assert.match(text, /REDACTED/);
  });

  it('writes one redacted JSONL line and never throws on a bad path parent', () => {
    const dir = mkdtempSync(join(tmpdir(), 'aurora-trace-'));
    const path = join(dir, 'nested', 'aurora.jsonl');
    const writer = createWriter({ path, agent: 'test-agent' });
    const ok = writer.write({
      type: 'tool_result',
      name: 'exec',
      message: 'ran with KEY=sk-ant-api03-abcdefghijklmnop',
      status: 'ok',
      durationMs: 4,
    });
    assert.equal(ok, true);
    const line = readFileSync(path, 'utf8').trim();
    const ev = JSON.parse(line);
    assert.equal(ev.type, 'tool_result');
    assert.equal(ev.agent, 'test-agent');
    assert.equal(typeof ev.ts, 'string');
    assert.equal(ev.message.includes('sk-ant'), false);
    assert.ok(ev.raw);
    rmSync(dir, { recursive: true, force: true });
  });
});
