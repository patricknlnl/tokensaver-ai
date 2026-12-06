/* Trial (0.37.0): the memory of a chat as a text file that Read gives back as images.
   After a compaction the model has a summary and a pointer to the whole .jsonl transcript, which is far too big to read.
   This writes the stretch the compaction summarized (what was said, every tool call, every result; no thinking) as plain
   text. Read as images in the dense letters that is about a fifth of the tokens of the same text. Measured on one chat
   (VERSLAG, 4 December 2026): 16 of 16 questions about details answered from those images, 5 of 16 from the summary.
   The file stays on this computer (LeanMap/geheugen); files older than two days are removed at the start of a session. */
import fs from 'node:fs';
import path from 'node:path';

export const MAX_TEKENS = 220_000; // fits in the 15 images one Read may give (248,000 characters were 13 images)
const STAART = 40e6; // of a long transcript only the end is read: the stretch since the compaction before is in it
const KNIPPEN = [Infinity, 4000, 1500, 600, 200];

const tekstVan = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(b => b && b.type === 'text' ? b.text || '' : `[${b && b.type}]`).join('\n') : '';
const knip = (s, n) => s.length <= n ? s : `${s.slice(0, n)} [...${s.length - n} more]`;
const aanroep = (b, n) => {
  const i = b.input || {}, naam = b.name;
  if (naam === 'Bash' || naam === 'PowerShell') return `> ${naam}: ${i.command || ''}`;
  if (naam === 'Read') return `> Read ${i.file_path}${i.offset ? ` ${i.offset}+${i.limit}` : ''}`;
  if (naam === 'Edit' || naam === 'Write') return `> ${naam} ${i.file_path}\n${knip(typeof i.content === 'string' ? i.content : `- ${i.old_string || ''}\n+ ${i.new_string || ''}`, n)}`;
  return `> ${naam} ${knip(JSON.stringify(i), Math.max(200, Math.min(n, 4000)))}`;
};

/** The rows (user and assistant, main chat) of the stretch the last compaction summarized, or of everything since it. */
export const stuk = (regels, nu = Date.now()) => {
  const rijen = [];
  for (const l of regels) {
    if (!l.includes('"message"')) continue;
    let j; try { j = JSON.parse(l); } catch { continue; }
    if (j.isSidechain || (j.type !== 'user' && j.type !== 'assistant')) continue;
    rijen.push(j);
  }
  const sam = []; rijen.forEach((r, n) => { if (r.isCompactSummary) sam.push(n); });
  if (!sam.length) return rijen;
  const laatste = sam[sam.length - 1], vers = nu - Date.parse(rijen[laatste].timestamp || 0) < 180e3;
  return vers ? rijen.slice(sam.length > 1 ? sam[sam.length - 2] + 1 : 0, laatste) : rijen.slice(laatste + 1);
};

export const tekst = (rijen, n) => {
  const uit = [];
  for (const r of rijen) {
    const c = (r.message || {}).content;
    for (const b of typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : []) {
      if (!b) continue;
      if (b.type === 'text' && b.text) uit.push(`${r.type === 'user' ? 'U' : 'A'}: ${b.text}`);
      else if (b.type === 'tool_use') uit.push(aanroep(b, n));
      else if (b.type === 'tool_result') uit.push(knip(tekstVan(b.content), n));
    }
  }
  return uit.join('\n');
};

/** Writes the memory file. -> { pad, tekens, regels, knip } or null when there is nothing worth keeping. */
export const maakGeheugen = (transcript, map, naam, nu = Date.now()) => {
  const h = fs.openSync(transcript, 'r'); let L;
  try { const z = fs.fstatSync(h).size, n = Math.min(z, STAART), b = Buffer.alloc(n); fs.readSync(h, b, 0, n, z - n); L = b.toString('utf8').split('\n'); if (n < z) L.shift(); } finally { fs.closeSync(h); }
  const rijen = stuk(L, nu);
  if (rijen.length < 10) return null;
  let t = '', k = 0;
  for (k of KNIPPEN) { t = tekst(rijen, k); if (t.length <= MAX_TEKENS) break; }
  if (t.length > MAX_TEKENS) t = `[the start is left out]\n${t.slice(t.indexOf('\n', t.length - MAX_TEKENS) + 1)}`;
  if (t.length < 8000) return null; // a summary holds that much
  fs.mkdirSync(map, { recursive: true, mode: 0o700 });
  const pad = path.join(map, `${naam}-${new Date(nu).toISOString().slice(0, 19).replace(/[-:T]/g, '')}.txt`).replace(/\\/g, '/');
  fs.writeFileSync(pad, t);
  return { pad, tekens: t.length, regels: t.split('\n').length, knip: Number.isFinite(k) ? k : 0 };
};
