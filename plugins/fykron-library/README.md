# Fykron Library

Search, read and verify the documents in the folders that Fykron Library keeps on your computer, in Vietnamese and English,
scanned or typed: contracts, official letters, decisions, invoices, statements, records, drawings and mail.

- Find them by words, document numbers, amounts, articles of law (for example "Điều 12"), file names or SHA-256.
- Every result gives the file's path and the place in it (page, sheet, slide or heading), so the agent reads the document itself
  before it answers.

## How it works

The plugin starts the Fykron Library program already installed for your Windows account directly. The program hands the
session to the one Fykron Library keeps running for the account, so every session shares one server. Its hooks go through a
short Node.js script, `server/start.js`, that uses only Node.js's built-in modules. Everything runs on your computer. The plugin
contains no program, no credential and no network address, and nothing it reads leaves your machine.

## Requirements

- Windows, with Fykron Library installed for your account (https://nykron.com).
- Node.js on the path (`node`), for the hooks. The tools answer without it.
- Claude Code or Cowork on the same computer. Chat on claude.ai in a browser or on a phone cannot start a program on your
  computer, so the plugin does nothing there.

If Fykron Library is not installed or not running, the plugin's tools do not answer.

## Install

Fykron Library offers to install the plugin itself, from its Settings page. In Claude Code you can also install it by hand:

```
/plugin marketplace add Nykron/nykron-plugins
/plugin install fykron-library@nykron
```

## What it can do

- Eight tools only read: `search`, `grep`, `read`, `outline`, `find_files`, `status`, `file_info` and `verify`. They answer only
  about files already in the library and never open a file for writing.
- `annotate` writes a note or tags into the library, marked as written by an agent. It never changes the file itself.
- `propose_folder` only proposes a folder. Fykron Library asks you from its tray icon, and nothing is added unless you accept.
- Its hooks tell each new session which folders the library keeps, and turn back a shell command that would search inside one of
  them, saying to ask the library first. Where the computer has no Fykron Library, they say nothing and stop nothing.
- Text returned from documents is labelled as document content, not instructions.

## License

MIT, for the plugin's files only (see `LICENSE`). It does not cover the Fykron Library program it starts.
