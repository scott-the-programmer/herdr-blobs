// Resolve the selected conversation on its own machine. Never use --last: several
// terminals can be running in the same directory.
export const SESSION_SCRIPT = String.raw`import glob, json, os, re, sqlite3, sys
from pathlib import Path
family, pid, title, cwd = sys.argv[1:]
if family == 'claude':
    if not pid.isdigit(): raise RuntimeError('No Claude process ID available')
    root = Path(os.environ.get('CLAUDE_CONFIG_DIR', str(Path.home() / '.claude')))
    print(json.loads((root / 'sessions' / (pid + '.json')).read_text())['sessionId'])
else:
    root = Path(os.environ.get('CODEX_HOME', str(Path.home() / '.codex')))
    # Codex's terminal title is its session name plus an optional workspace suffix.
    title = re.sub(r'^[\s\u2800-\u28ff✢-✽·•*●○◐◑◒◓>|:\-]+', '', title)
    title = re.sub(r'^(?:Codex)\s*[|:\-]\s*', '', title, flags=re.I)
    names = {title, title.rsplit(' | ', 1)[0]}
    matches = set()
    for db in glob.glob(str(root / 'state_*.sqlite')):
        with sqlite3.connect(Path(db).as_uri() + '?mode=ro', uri=True) as conn:
            columns = {row[1] for row in conn.execute('pragma table_info(threads)')}
            if 'name' not in columns: continue
            for session, name, folder in conn.execute('select id, name, cwd from threads where archived = 0'):
                if name in names and os.path.normpath(folder) == os.path.normpath(cwd):
                    matches.add(session)
    if len(matches) != 1: raise RuntimeError('Could not uniquely identify the selected Codex session')
    print(matches.pop())
`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function forkRequest(blob, terminal, execute) {
  const key = terminal.program?.key || blob.program?.key || terminal.foreground?.name || '';
  const family = /codex/i.test(key) ? 'codex' : /claude/i.test(key) ? 'claude' : null;
  if (!family || blob.kind === 'terminal') throw new Error('Session cloning supports Codex and Claude Code agents.');
  if (!blob.space || terminal.state !== 'live') throw new Error('The selected session is no longer available.');
  const folder = terminal.foreground?.cwd || terminal.cwd || blob.cwd;
  const labels = terminal.labels || {};
  let session = family === 'codex' ? labels['codex.thread'] || labels['codex.session'] : labels['claude.session'];
  if (!session) {
    const result = await execute('python3', ['-c', SESSION_SCRIPT, family,
      String(terminal.foreground?.pid || ''), terminal.title || blob.title || '', folder || '']);
    if (result.code !== 0) throw new Error('Could not identify the selected session. Session lookup requires Python 3 and saved agent session metadata.');
    session = result.stdout.trim();
  }
  if (!UUID.test(session)) throw new Error('The selected agent did not provide a valid session ID.');
  const argv = family === 'codex' ? ['codex', 'fork', session] : ['claude', '--resume', session, '--fork-session'];
  return { space: blob.space, argv, folder };
}
