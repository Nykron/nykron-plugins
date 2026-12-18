# NYKRON plugins

Plugins by NYKRON for AI agents: Claude Code and Claude Cowork, Codex, and Cursor. Each agent reads its own files here
(`.claude-plugin/`, `.agents/plugins/` and `.codex-plugin/`, `.cursor-plugin/`), and every plugin is released for all of them
under one version.

## fykron-library

Search, read and verify the documents in the folders that Fykron Library keeps on your computer, in Vietnamese and English,
scanned or typed:

- by words, document numbers, amounts, articles of law (for example "Điều 12"), file names or SHA-256;
- with the file's path and the place in it (page, sheet, slide or heading) for everything found.

Claude Code starts the Fykron Library program already installed for your Windows account directly
(`%LOCALAPPDATA%\Programs\Fykron Library\current\FykronLibrary.exe mcp`). That command hands the session to the one Fykron
Library keeps running for the account, so every session shares one server. The plugin's hooks, and Codex and Cursor, go through
a short Node.js script, `plugins/fykron-library/server/start.js`, that uses only Node.js's built-in modules. Everything runs on
your computer. The plugin contains no program, no credential and no network address, and nothing it reads leaves your machine.

### Requirements

- Windows, with Fykron Library installed for your account.
- Node.js on the path (`node`), for the hooks, and for Codex and Cursor to start the program. Without it, Claude Code's tools
  still answer, and Fykron Library's installer gives Codex the same tools directly.
- Claude Code (terminal or the Code tab of the desktop app), Cowork, Codex or Cursor, running on the same computer. Chat on
  claude.ai in a browser or on a phone cannot start a program on your computer, so the plugin does nothing there.

### Install

In Claude Code:

```
/plugin marketplace add Nykron/nykron-plugins
/plugin install fykron-library@nykron
```

In the Claude desktop app: **Customize > Plugins > Add > Add marketplace**, enter `Nykron/nykron-plugins`, then install
**fykron-library**.

In Codex:

```
codex plugin marketplace add Nykron/nykron-plugins
codex plugin add fykron-library@nykron
```

In Cursor, add the marketplace `Nykron/nykron-plugins` and install **Fykron Library**.

Fykron Library's installer also gives Cursor the same tools directly, so a person who installs the plugin in Cursor too may
see each tool twice there.

If Fykron Library is not installed or not running, the plugin's tools do not answer. Install Fykron Library first.

### What the plugin can do

- Eight tools only read: `search`, `grep`, `read`, `outline`, `find_files`, `status`, `file_info` and `verify`. They answer only
  about files already in the library, and they never open a file for writing.
- `annotate` writes a note or tags into the library, marked as written by an agent. It never changes the file itself.
- `propose_folder` only proposes a folder. Fykron Library asks you from its tray icon, and nothing is added unless you accept.
- Its hooks tell each new session which folders the library keeps, and refuse a shell command that would search inside one of them,
  saying to ask the library first. The agent can still run such a command by putting `FYKRON_CHECKED=1` in front of it. In
  a cloud session that reaches your computer, where the program itself cannot be asked, they tell the session of the library and
  refuse a search through `device_bash` in the same way. Where your own computer has no Fykron Library, they say nothing and stop
  nothing.
- Text returned from documents is labelled as document content, not instructions.

### Versions and releases

NYKRON's standard (workspace RULE 10): a plugin is versioned `YY.M.N`, for example `26.12.1`. `YY.M` is the UTC year and
month of the release and `N` is the number of that plugin's release within the month: 1 for the first release of each UTC month,
then counting on. `27.1.1` is above `26.12.7` because the year and month are compared first. The form is valid SemVer, so the
marketplaces of Claude, Codex and Cursor still compare it as an increasing version. There is no
`-rc` or `-beta` suffix.

- The version lives in one file per plugin, `plugins/<plugin>/VERSION`. `node scripts/version.mjs sync` writes it into the
  three `plugin.json` manifests and the marketplace manifest, so they cannot drift; edit nothing by hand.
- `node scripts/version.mjs check` fails unless the form is right, every manifest agrees, and the version is above the last
  release. It runs as a pre-commit hook (`git config core.hooksPath .githooks`) and in GitHub Actions.
- `node scripts/version.mjs next` prints the next version. To release: write it to `VERSION`, run `sync` and `check`, commit,
  then tag that commit `<plugin>/v<YY.M.N>` (for example `fykron-library/v26.12.1`) and push.

### License

The plugin's files are under the MIT License (`plugins/fykron-library/LICENSE`). It covers the plugin only, not the Fykron
Library program it starts.
