// NYKRON RULE 10 version stamping for this repository. Node.js built-ins only.
//
//   node scripts/version.mjs sync    write each plugin's VERSION into its manifests and the marketplace manifests
//   node scripts/version.mjs check   fail unless every manifest agrees with VERSION, the form is YY.M.N, and it is
//                                    above the last release (the newest tag <plugin>/v<YY.M.N>)
//   node scripts/version.mjs next    print the next version for a release made now; --at <ISO instant> for another time
//
// YY.M is the UTC year and month of the release, N counts that month's releases of the plugin from 1.
// One source per plugin: plugins/<plugin>/VERSION. Tags: <plugin>/v<YY.M.N>. No pre-release suffix.
// Plain-text edits (not JSON re-serialising) so the manifests keep their formatting.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FORM = /^([1-9]\d?|1\d\d|2[0-4]\d|25[0-5])\.([1-9]|1[0-2])\.([1-9]\d{0,4})$/; // RULE 10 §1: YY<=255, M 1-12, N 1-65535
const TAG = /^(.+)\/v(\d+\.\d+\.\d+)$/;
const LEGACY_BASELINE = [1, 6, 0]; // last release under the old scheme (no tag); the first YY.M.N must exceed it

const plugins = readdirSync(join(root, 'plugins'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(root, 'plugins', d.name, 'VERSION')))
  .map((d) => d.name);

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
const read = (file) => readFileSync(join(root, file), 'utf8');
const sourceOf = (p) => read(`plugins/${p}/VERSION`).trim();

function manifestsOf(p) {
  const files = [];
  for (const dir of ['.claude-plugin', '.codex-plugin', '.cursor-plugin']) {
    const f = `plugins/${p}/${dir}/plugin.json`;
    if (existsSync(join(root, f))) files.push({ file: f, plugin: null });
  }
  // Marketplace manifests that carry a version for this plugin (Claude's does; Codex's and Cursor's name the plugin only).
  for (const f of ['.claude-plugin/marketplace.json', '.agents/plugins/marketplace.json', '.cursor-plugin/marketplace.json']) {
    if (existsSync(join(root, f))) files.push({ file: f, plugin: p });
  }
  return files;
}

// Plain-text locator of the "version" property: top-level for plugin.json, inside the plugin's entry for a marketplace.
function versionSpan(text, plugin) {
  let from = 0;
  let to = text.length;
  if (plugin) {
    const at = text.search(new RegExp(`"name"\\s*:\\s*"${plugin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
    if (at < 0) return null;
    // The entry is the object that holds this name: walk back to its "{" and forward to the matching "}".
    from = text.lastIndexOf('{', at);
    let depth = 0;
    let inString = false;
    for (let i = from; i < text.length; i++) {
      const c = text[i];
      if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; continue; }
      if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { to = i; break; }
    }
  }
  const m = /"version"\s*:\s*"([^"]*)"/.exec(text.slice(from, to));
  if (!m) return null;
  const start = from + m.index + m[0].lastIndexOf(m[1]);
  return { start, end: start + m[1].length, value: m[1] };
}

function lastRelease(p) {
  let tags = [];
  try { tags = execFileSync('git', ['tag', '--list', `${p}/v*`], { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean); } catch { /* no git */ }
  let best = null;
  for (const t of tags) {
    const m = TAG.exec(t);
    if (!m || m[1] !== p || !FORM.test(m[2])) continue;
    if (!best || cmp(parse(m[2]), parse(best.version)) > 0) best = { tag: t, version: m[2] };
  }
  return best;
}

function tagCommit(tag) {
  try { return execFileSync('git', ['rev-list', '-n', '1', tag], { cwd: root, encoding: 'utf8' }).trim(); } catch { return null; }
}
function headCommit() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch { return null; }
}

const command = process.argv[2];
let failed = false;
const fail = (m) => { console.error(`version: ${m}`); failed = true; };

if (command === 'sync') {
  for (const p of plugins) {
    const v = sourceOf(p);
    if (!FORM.test(v)) { fail(`${p}: VERSION "${v}" is not YY.M.N`); continue; }
    for (const { file, plugin } of manifestsOf(p)) {
      const text = read(file);
      const span = versionSpan(text, plugin);
      if (!span) { if (!plugin) fail(`${file}: no "version" property`); continue; }
      if (span.value !== v) {
        writeFileSync(join(root, file), text.slice(0, span.start) + v + text.slice(span.end));
        console.log(`${file}: ${span.value} -> ${v}`);
      }
    }
  }
} else if (command === 'check') {
  for (const p of plugins) {
    const v = sourceOf(p);
    if (!FORM.test(v)) { fail(`${p}: VERSION "${v}" is not YY.M.N (RULE 10 §1: YY ≤ 255, M 1-12 with no leading zero, N 1-65535, no pre-release)`); continue; }
    for (const { file, plugin } of manifestsOf(p)) {
      const span = versionSpan(read(file), plugin);
      if (!span) { if (!plugin) fail(`${file}: no "version" property`); continue; }
      if (span.value !== v) fail(`${file}: version "${span.value}" differs from plugins/${p}/VERSION "${v}" (run: node scripts/version.mjs sync)`);
    }
    const last = lastRelease(p);
    const cur = parse(v);
    if (last) {
      const c = cmp(cur, parse(last.version));
      const sameCommit = tagCommit(last.tag) === headCommit();
      if (c < 0) fail(`${p}: ${v} is below the last release ${last.version} (${last.tag})`);
      else if (c === 0 && !sameCommit) fail(`${p}: ${v} was already released as ${last.tag} on another commit; raise it`);
    } else if (cmp(cur, LEGACY_BASELINE) <= 0) {
      fail(`${p}: ${v} is not above the last release under the old scheme (${LEGACY_BASELINE.join('.')})`);
    }
    if (!failed) console.log(`${p} ${v}: ok (tag ${p}/v${v}${last ? `, last release ${last.version}` : ', no release tag yet'})`);
  }
} else if (command === 'next') {
  const at = process.argv.indexOf('--at');
  const now = at > 0 ? new Date(process.argv[at + 1]) : new Date();
  const [yy, m] = [now.getUTCFullYear() % 100, now.getUTCMonth() + 1];
  // N of a version of this month, 0 for any other: a new month starts again at 1.
  const counterOf = (v) => { const [y, mm, n] = parse(v); return y === yy && mm === m ? n : 0; };
  for (const p of plugins) {
    const last = lastRelease(p);
    // VERSION may already hold this month's next number, written but not tagged yet.
    const n = Math.max(last ? counterOf(last.version) + 1 : 1, counterOf(sourceOf(p)));
    const v = `${yy}.${m}.${n}`;
    if (last && cmp(parse(v), parse(last.version)) <= 0) { fail(`${p}: ${v} is not above the last release ${last.version}; the clock is behind it`); continue; }
    console.log(`${p}: ${v}  (tag ${p}/v${v})`);
  }
} else {
  console.error('usage: node scripts/version.mjs sync|check|next');
  process.exit(2);
}
process.exit(failed ? 1 : 0);
