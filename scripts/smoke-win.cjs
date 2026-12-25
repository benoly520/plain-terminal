const assert = require('node:assert/strict');
const { spawnSession, listWslDistributions } = require('../windows-pty.cjs');

async function check(profile, command, expected, distro) {
  await new Promise((resolve, reject) => {
    const term = spawnSession(profile, 100, 28, distro);
    let output = '';
    const timer = setTimeout(() => {
      try { term.kill(); } catch { /* already exited */ }
      reject(new Error(`${profile} timed out: ${JSON.stringify(output.slice(-1500))}`));
    }, 25000);
    term.onData(data => { output += data; });
    term.onExit(({ exitCode }) => {
      clearTimeout(timer);
      try {
        assert.equal(exitCode, 0, output);
        assert.match(output, expected);
        console.log(`PASS ${profile}`);
        resolve();
      } catch (error) { reject(error); }
    });
    term.write(`${command}\rexit\r`);
  });
}
(async () => {
  await check('powershell', "Write-Output (123 * 456)", /56088/);
  await check('cmd', 'set /a 123*456', /56088/);
  const ubuntu = (await listWslDistributions()).find(item => item.distro === 'Ubuntu');
  if (!ubuntu) { console.log('SKIP WSL smoke test (Ubuntu is not registered)'); return; }
  await check('wsl', 'printf "CHECK=%s\\n" "$((123*456))"; cat /etc/os-release', /CHECK=56088[\s\S]*ID=ubuntu/, ubuntu.distro);
})().catch(error => { console.error(error); process.exitCode = 1; });
