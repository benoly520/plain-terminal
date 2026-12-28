const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const pty = require('node-pty');
const { execFile } = require('node:child_process');
const { promisify, TextDecoder } = require('node:util');
const exec = promisify(execFile);
const wslCompletion = require('./wsl-completion.cjs');

const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const powershellExe = path.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const cmdExe = path.join(system, 'cmd.exe');
const wslExe = path.join(system, 'wsl.exe');
const profiles = new Map([
  ['powershell', [powershellExe, ['-NoLogo']]],
  ['cmd', [cmdExe, []]],
]);
function decodeWsl(buffer) {
  // WSL normally writes UTF-16LE to redirected stdout; accept UTF-8 too.
  if (buffer.includes(0) || (buffer[0] === 0xff && buffer[1] === 0xfe)) return buffer.toString('utf16le').replace(/^\uFEFF/, '');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return buffer.toString('utf16le'); }
}
function parseWslNames(output) {
  return [...new Set(decodeWsl(output).split(/\r?\n/).filter(name => name.trim() && !/[\u0000-\u001f\u007f]/.test(name)))];
}
const readWsl = flag => exec(wslExe, ['--list', flag], { encoding: 'buffer', windowsHide: true, timeout: 5000 });
let knownDistributions = new Set();
let discovery;
function listWslDistributions() {
  if (process.platform !== 'win32' || !fs.existsSync(wslExe)) return Promise.resolve([]);
  if (discovery) return discovery;
  discovery = (async () => {
    const [{ stdout }, verbose] = await Promise.all([
      readWsl('--quiet'),
      readWsl('--verbose').then(result => decodeWsl(result.stdout), () => ''),
    ]);
    const names = parseWslNames(stdout);
    const defaultLine = verbose.split(/\r?\n/).find(line => /^\s*\*/.test(line))?.replace(/^\s*\*\s*/, '');
    const defaultName = names.filter(name => defaultLine?.startsWith(name) && /^\s/.test(defaultLine.slice(name.length)))
      .sort((a, b) => b.length - a.length)[0];
    knownDistributions = new Set(names);
    return names.map(name => ({ id: 'wsl', name, distro: name, isDefault: name === defaultName }));
  })().finally(() => { discovery = undefined; });
  return discovery;
}
async function listShells() {
  return [{ id: 'powershell', name: 'PowerShell' }, { id: 'cmd', name: 'CMD' }, ...await listWslDistributions()];
}

// Use the distribution's configured shell. Only Bash gets a temporary rcfile;
// the user's startup files are sourced normally and are never rewritten.
const wslBootstrap = String.raw`if [ "$#" -ne 0 ]; then
  cd -- "$1" || { printf 'Plain Terminal: cannot open directory: %s\n' "$1" >&2; exit 1; }
fi
shell=\${SHELL:-/bin/sh}
case "$shell" in
  */bash|bash) exec "$shell" --rcfile /dev/fd/3 -i 3<<'PLAIN_TERMINAL_RC'
[[ ! -r ~/.bashrc ]] || source ~/.bashrc
__plain_terminal_report_directory() {
  local previous_status=$? LC_ALL=C ch encoded='' i
  for ((i=0; i<\${#PWD}; i++)); do
    ch=\${PWD:i:1}
    case "$ch" in
      [a-zA-Z0-9/._~-]) encoded+=$ch ;;
      *) printf -v ch '%%%02X' "'$ch"; encoded+=$ch ;;
    esac
  done
  printf '\033]7;file://%s\007' "$encoded"
  return "$previous_status"
}
if [[ $(declare -p PROMPT_COMMAND 2>/dev/null) == 'declare -a '* ]]; then
  PROMPT_COMMAND+=(__plain_terminal_report_directory)
else
  PROMPT_COMMAND=("$PROMPT_COMMAND" __plain_terminal_report_directory)
fi
${wslCompletion}
PLAIN_TERMINAL_RC
  ;;
  *) exec "$shell" -i ;;
esac`.replaceAll('\\$', '$');

function isWslDirectory(value) {
  return typeof value === 'string' && value.startsWith('/') && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value);
}

function spawnSession(profile, cols, rows, distro, cwd) {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('此版本需要 Windows 11 x64。');
  let spec = profiles.get(profile);
  if (profile === 'wsl') {
    if (!knownDistributions.has(distro)) throw new Error('WSL distribution is not in the discovered list.');
    if (cwd !== undefined && !isWslDirectory(cwd)) throw new Error('Invalid WSL directory.');
    spec = [wslExe, ['--distribution', distro, '--cd', '~', '--exec', '/bin/sh', '-c', wslBootstrap, 'plain-terminal', ...(cwd === undefined ? [] : [cwd])]];
  }
  if (!spec) throw new Error('不支持的终端类型。');
  const [executable, args] = spec;
  if (!fs.existsSync(executable)) throw new Error(`未找到 ${executable}`);
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
  delete env.ELECTRON_RUN_AS_NODE;
  return pty.spawn(executable, args, { cols, rows, cwd: os.homedir(), env, useConpty: true });
}
module.exports = { spawnSession, listWslDistributions, listShells, parseWslNames, isWslDirectory };
