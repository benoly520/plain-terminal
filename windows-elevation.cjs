const { execFile, execFileSync } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const profiles = new Set(['powershell', 'cmd']);

function runPowerShell(script, env, timeout) {
  return exec(powershell, powerShellArgs(script), {
    env, timeout, windowsHide: true,
  });
}

function startupProfile(args) {
  const profile = args.find(arg => arg.startsWith('--admin-shell='))?.slice('--admin-shell='.length);
  return profiles.has(profile) ? profile : 'powershell';
}

function powerShellArgs(script) {
  return ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')];
}

function isAdministrator() {
  if (process.platform !== 'win32') return false;
  const result = execFileSync(powershell, powerShellArgs(`$ErrorActionPreference = 'Stop'
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
[Console]::WriteLine($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))`), {
    windowsHide: true, timeout: 10000, encoding: 'utf8',
  }).trim();
  if (result !== 'True' && result !== 'False') throw new Error('Could not determine Windows process privileges.');
  return result === 'True';
}

async function launchAdministrator(executable, profile) {
  if (process.platform !== 'win32' || !profiles.has(profile)) throw new Error('Unsupported administrator session.');
  // Only fixed profile flags cross UAC; the executable path is data, never PowerShell source.
  const { stdout } = await runPowerShell(`try {
  Start-Process -FilePath $env:PLAIN_TERMINAL_ELEVATION_EXE -ArgumentList ('--admin-shell=' + $env:PLAIN_TERMINAL_ELEVATION_PROFILE) -Verb RunAs -ErrorAction Stop
  [Console]::WriteLine('launched')
} catch {
  for ($errorCause = $_.Exception; $null -ne $errorCause; $errorCause = $errorCause.InnerException) {
    if ($errorCause -is [System.ComponentModel.Win32Exception] -and $errorCause.NativeErrorCode -eq 1223) {
      [Console]::WriteLine('cancelled')
      exit 0
    }
  }
  throw
}`, { ...process.env, PLAIN_TERMINAL_ELEVATION_EXE: executable, PLAIN_TERMINAL_ELEVATION_PROFILE: profile }, 0);
  const result = stdout.trim();
  if (result !== 'launched' && result !== 'cancelled') throw new Error('Unexpected elevation result.');
  return result;
}

module.exports = { isAdministrator, launchAdministrator, startupProfile };
