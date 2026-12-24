const assert = require('node:assert/strict');
const { spawnSession } = require('../windows-pty.cjs');

async function check(profile, command, expected) {
  await new Promise((resolve, reject) => {
    const term = spawnSession(profile, 100, 28);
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
  await check('ubuntu', 'printf "CHECK=%s\\n" "$((123*456))"; cat /etc/os-release', /CHECK=56088[\s\S]*ID=ubuntu/);
})().catch(error => { console.error(error); process.exitCode = 1; });
