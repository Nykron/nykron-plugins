'use strict';

// Starts the Fykron Library program installed for this Windows account and hands it this process's standard input and output,
// so an agent talks to the installed program itself: over MCP, or, started with "hook", to answer one of the agent's hooks. The plugin
// holds no program: `current` is the folder every update of the program points again, so this follows each upgrade and rollback.
//
// A cloud session runs its hooks on a computer of its own, where the program is not, while its agent reaches the person's computer
// through tools. There this script answers the hooks itself, from what they say alone (ADR-691).

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const verb = process.argv[2] === 'hook' ? 'hook' : 'mcp';

const TOOLS = 'Their names hold fykron-library, and ToolSearch "fykron-library" loads them when they are deferred.';

const CHECKED = 'FYKRON_CHECKED=1';

// Programs that look through folders, or turn documents into text or pictures, which the library has done already.
const SEARCHES = new Set(['find', 'fd', 'fdfind', 'rg', 'ag', 'ack', 'tree']);
const CONVERTERS = new Set(['pdftotext', 'pdftoppm', 'pdftohtml', 'pdfimages', 'pdfgrep', 'mutool', 'tesseract', 'ocrmypdf', 'pandoc', 'docx2txt', 'antiword', 'catdoc', 'xlsx2csv', 'ssconvert', 'soffice', 'libreoffice']);
const BEFORE = new Set(['sudo', 'time', 'env', 'nice', 'command', 'nohup', 'xargs', 'timeout', 'do', 'then', 'else', '!']);

if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
  start(path.join(process.env.LOCALAPPDATA, 'Programs', 'Fykron Library', 'current', 'FykronLibrary.exe'));
} else if (verb === 'hook') {
  elsewhere();
} else {
  fail('Fykron Library runs on Windows only, for the account that installed it.');
}

// A hook never stands in the agent's way: where the program cannot answer, it ends with nothing said.
function fail(message) {
  if (verb === 'mcp') {
    process.stderr.write(`fykron-library: ${message}\n`);
  }

  process.exit(verb === 'hook' ? 0 : 1);
}

function start(program) {
  if (!fs.existsSync(program)) {
    fail(`Fykron Library is not installed for this Windows account (${program} was not found). Install it, then start the agent again.`);
  }

  const child = spawn(program, [verb], { stdio: 'inherit', windowsHide: true });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
    process.on(signal, () => child.kill());
  }

  child.on('error', (error) => fail(`Fykron Library could not be started: ${error.message}`));
  child.on('exit', (code, signal) => process.exit(verb === 'hook' ? 0 : code ?? (signal ? 1 : 0)));
}

function elsewhere() {
  let said = null;
  try {
    said = answer(JSON.parse(fs.readFileSync(0, 'utf8')));
  } catch {
    // A question that cannot be read is not answered.
  }

  if (said) {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: said }));
  }
}

function answer(asked) {
  const event = asked.hook_event_name;
  if (event === 'SessionStart' || event === 'SubagentStart') {
    return { hookEventName: event, additionalContext: told() };
  }

  const command = asked.tool_input?.command;
  const program = event === 'PreToolUse' && /device_bash$/.test(asked.tool_name ?? '') && typeof command === 'string' ? searching(command) : null;
  return program && { hookEventName: event, permissionDecision: 'deny', permissionDecisionReason: refusal(program) };
}

function told() {
  return `Where this session has the tools of Fykron Library, it reaches a library on the person's own computer that already holds the name, the place and the text of every document in the folders the person keeps in it, scans included, and folders that are not connected to this session too. ${TOOLS}
Ask it before device_bash for anything about the person's files: what a document says, where a file or a folder is, and where files are to be saved, moved or sorted. find_files finds a folder or a file by a name however short, such as "new"; status names the folders kept; search finds what documents say; read gives a document's text; grep finds a pattern. It answers in seconds, where find, grep or ls -R through device_bash take minutes, see the connected folders alone and miss what is scanned.`;
}

function refusal(program) {
  return `Ask Fykron Library in place of ${program}: it already holds the documents of the person's computer, scans included, in folders that are not connected to this session too, and answers in seconds where this takes minutes. find_files (name, under) finds a folder or a file by a name, however short; status names the folders kept; search (query, also, under) finds what documents say; grep (pattern, under) a pattern; read (file: the full Windows path) gives a document's text. ${TOOLS} If the library was asked, does not keep this folder, or this session has no such tools, put ${CHECKED} in front of the command.`;
}

// The program of a command that searches or converts the person's files, or null. Commands are read in their common forms; what is not
// understood runs, and so does one that says the library was asked or that names the shell's own folders alone.
function searching(command, depth = 0) {
  if (command.includes(CHECKED)) {
    return null;
  }

  // A shell handed its command as one word: bash -lc "...".
  const inner = /(?:^|\s)-l?c\s+(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(command);
  const within = inner && depth < 3 ? searching(inner[1] ?? inner[2], depth + 1) : null;
  if (within) {
    return within;
  }

  const own = /(?:^|[\s"'=])\/(?:tmp|usr|etc|var|opt|proc)(?:\/|["'\s]|$)/.test(command);
  if (own && !/mnt|~|\$|[A-Za-z]:[\\/]/.test(command)) {
    return null;
  }

  // What stands in quotes is a name or a pattern, never a program after another.
  const bare = command.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 'Q');
  for (const part of bare.split(/[|;&\n()`]+/)) {
    const words = part.trim().split(/\s+/);
    const first = words.findIndex((word) => !BEFORE.has(word) && !/^\w+=/.test(word) && !/^\d+[smh]?$/.test(word));
    if (first < 0) {
      continue;
    }

    const program = words[first].replace(/^.*[\\/]/, '').toLowerCase();
    const options = words.slice(first + 1).filter((word) => word.startsWith('-') || word.startsWith('/'));
    const short = (letters) => options.some((option) => new RegExp(`^-[A-Za-z]*[${letters}]`).test(option) && !option.startsWith('--'));
    const long = (...names) => options.some((option) => names.includes(option.toLowerCase()));
    if (SEARCHES.has(program) || CONVERTERS.has(program)
      || (/^[ef]?grep$|^zgrep$/.test(program) && (short('rR') || long('--recursive', '--dereference-recursive')))
      || (program === 'ls' && (short('R') || long('--recursive')))
      || (/^(?:dir|get-childitem|gci)$/.test(program) && long('/s', '-recurse', '-r'))) {
      return program;
    }
  }

  return null;
}
