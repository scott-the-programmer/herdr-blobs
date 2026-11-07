import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const source = readFileSync(new URL('../mods/blob-garden/fork.js', import.meta.url), 'utf8');
const { forkRequest, SESSION_SCRIPT } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const id = '12345678-1234-1234-1234-123456789abc';

test('fork requests use explicit session IDs and never replay original prompts or resume arguments', async () => {
  for (const family of ['codex', 'claude']) {
    const blob = { space: 'remote/space', program: { key: family } };
    const terminal = { state: 'live', argv: [family, 'original task'], cwd: '/old', foreground: { cwd: '/current', pid: 123 } };
    const calls = [];
    const request = await forkRequest(blob, terminal, async (...args) => { calls.push(args); return { code: 0, stdout: id + '\n' }; });
    assert.deepEqual(request, { space: blob.space, folder: '/current', argv: family === 'codex'
      ? ['codex', 'fork', id] : ['claude', '--resume', id, '--fork-session'] });
    assert.equal(calls[0][0], 'python3');
    assert.deepEqual(calls[0][1].slice(2), [family, '123', '', '/current']);
  }
});

test('unsupported, missing, failed, or invalid session metadata cannot launch a fresh session', async () => {
  const blob = { space: 'space', program: { key: 'codex' } };
  const terminal = { state: 'live' };
  await assert.rejects(forkRequest({ ...blob, kind: 'terminal' }, terminal), /supports Codex/);
  await assert.rejects(forkRequest({ ...blob, program: { key: 'other' } }, terminal), /supports Codex/);
  await assert.rejects(forkRequest(blob, { state: 'exited' }), /no longer available/);
  await assert.rejects(forkRequest(blob, terminal, async () => ({ code: 1 })), /Could not identify/);
  await assert.rejects(forkRequest(blob, terminal, async () => ({ code: 0, stdout: 'not-a-session' })), /valid session ID/);
});

test('lookup resolves Claude by PID and Codex by unique name and cwd, rejecting ambiguity', () => {
  const root = mkdtempSync(join(tmpdir(), 'blobs-fork-'));
  const env = { ...process.env, CODEX_HOME: root, CLAUDE_CONFIG_DIR: root };
  const lookup = (family, pid, title, cwd) => spawnSync('python3', ['-c', SESSION_SCRIPT, family, pid, title, cwd], { env, encoding: 'utf8' });
  try {
    mkdirSync(join(root, 'sessions'));
    writeFileSync(join(root, 'sessions', '123.json'), JSON.stringify({ sessionId: id }));
    assert.equal(lookup('claude', '123', '', '').stdout.trim(), id);
    assert.notEqual(lookup('claude', '999', '', '').status, 0);
    const setup = spawnSync('python3', ['-c', `import sqlite3,sys
c=sqlite3.connect(sys.argv[1])
c.execute('create table threads (id text, name text, cwd text, archived integer)')
c.executemany('insert into threads values (?, ?, ?, 0)', [(sys.argv[2], "Fix O'Brien", '/repo'), ('other', "Fix O'Brien", '/elsewhere')])
c.commit()`, join(root, 'state_5.sqlite'), id], { encoding: 'utf8' });
    assert.equal(setup.status, 0, setup.stderr);
    assert.equal(lookup('codex', '', "⠇ Fix O'Brien | repo", '/repo').stdout.trim(), id);
    assert.notEqual(lookup('codex', '', 'Wrong session', '/repo').status, 0);
    spawnSync('python3', ['-c', `import sqlite3,sys
c=sqlite3.connect(sys.argv[1]); c.execute("insert into threads values ('duplicate', ?, '/repo', 0)", ("Fix O'Brien",)); c.commit()`, join(root, 'state_5.sqlite')]);
    assert.notEqual(lookup('codex', '', "Fix O'Brien", '/repo').status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
