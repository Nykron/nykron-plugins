'use strict';

// Starts the Fykron Library program installed for this Windows account and hands it this process's standard input and output,
// so an agent talks to the installed program itself: over MCP, or, started with "hook", to answer one of the agent's hooks. The plugin
// holds no program: `current` is the folder every update of the program points again, so this follows each upgrade and rollback.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const verb = process.argv[2] === 'hook' ? 'hook' : 'mcp';

// A hook never stands in the agent's way: where the program cannot answer, it ends with nothing said.
function fail(message) {
  if (verb === 'mcp') {
    process.stderr.write(`fykron-library: ${message}\n`);
  }

  process.exit(verb === 'hook' ? 0 : 1);
}

const local = process.env.LOCALAPPDATA;
if (process.platform !== 'win32' || !local) {
  fail('Fykron Library runs on Windows only, for the account that installed it.');
}

const program = path.join(local, 'Programs', 'Fykron Library', 'current', 'FykronLibrary.exe');
if (!fs.existsSync(program)) {
  fail(`Fykron Library is not installed for this Windows account (${program} was not found). Install it, then start the agent again.`);
}

const child = spawn(program, [verb], { stdio: 'inherit', windowsHide: true });

for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
  process.on(signal, () => child.kill());
}

child.on('error', (error) => fail(`Fykron Library could not be started: ${error.message}`));
child.on('exit', (code, signal) => process.exit(verb === 'hook' ? 0 : code ?? (signal ? 1 : 0)));
