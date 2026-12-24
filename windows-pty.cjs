const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const pty = require('node-pty');

const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const profiles = new Map([
  ['powershell', [path.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoLogo']]],
  ['cmd', [path.join(system, 'cmd.exe'), []]],
  ['ubuntu', [path.join(system, 'wsl.exe'), ['--distribution', 'Ubuntu', '--cd', '~']]],
]);

function spawnSession(profile, cols, rows) {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('此版本需要 Windows 11 x64。');
  const spec = profiles.get(profile);
  if (!spec) throw new Error('不支持的终端类型。');
  const [executable, args] = spec;
  if (!fs.existsSync(executable)) throw new Error(`未找到 ${executable}`);
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
  delete env.ELECTRON_RUN_AS_NODE;
  return pty.spawn(executable, args, { cols, rows, cwd: os.homedir(), env, useConpty: true });
}
module.exports = { spawnSession };
