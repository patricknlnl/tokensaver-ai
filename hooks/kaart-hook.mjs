/* Points agents to the map (skill kaart). One rule at the start; one tip per session when a long file is read whole;
   only reading a whole chat file (.jsonl of Claude Code, over 200 kB) is refused. Any problem: say nothing and let the tool go on.
   A whole read of a long file (36 kB or more in the main chat, in a subagent only one Read cannot give whole: measured, below that the map costs more) is cut to its first part,
   the map and the passages with rare words of the task, once per file and agent; reading it again gives all of it. A task that asks for the whole text is left alone.
   Every line read after the map is measured at its real size and taken off the saving, which can so turn out below zero; a kind of file of which more than half is read anyway is left alone.
   Keeps numbers only (LeanMap/log.jsonl: time, kind, sizes; no names or text). Sends nothing. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { maakGeheugen } from './geheugen.mjs';
import { openVanMap } from './tegoed.mjs';

const SOORT = /^\.(md|markdown|mdx|txt|rst|json|csv|tsv|log|m?js|cjs|jsx|tsx?|py|php|ps1|sh|go|rs|rb|sql|css|scss|html?|c|h|cc|cpp|cs|java|kt|swift)$/;
const start = () => { try {
  const i = JSON.parse(fs.readFileSync(0, 'utf8')), ev = i.hook_event_name;
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '../skills/kaart/scripts/kaart.mjs').replace(/\\/g, '/');
  const hoe = `node "${script}" <file> (map), then <file> 3,5 (those parts) or <file> find <word,word>; several calls in one command`;
  // The desktop app from the Windows Store gets its own copy of this folder from Windows; a terminal sees the plain one. When the app's copy exists, every surface uses it, so the credit, the settings and the counters are the same in both.
  const thuis = os.homedir(), pakket = b => { const p = path.join(b, 'Packages/Claude_pzs8sxrjxfjjc/LocalCache/Local'); return fs.existsSync(path.join(p, 'LeanMap')) ? p : b; }, basis = process.platform === 'win32' ? pakket(process.env.LOCALAPPDATA || path.join(thuis, 'AppData/Local')) : process.platform === 'darwin' ? path.join(thuis, 'Library/Application Support') : path.join(thuis, '.local/share');
  const tok = x => Math.ceil(x / 2.05);
  // Numbers only. Own costs (rule, skill list, skill text, tips) and reading after the map are taken off what is shown as saved.
  const naam = String(i.session_id || 'none').replace(/[^\w-]/g, '').slice(0, 40);
  const bij = (soort, f) => { for (const s of ['-' + naam, '']) try { const p = path.join(basis, 'LeanMap', soort + s + '.json'); let c = {}; try { c = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { } for (const k of ['n', 'inG', 'inZ']) if (!Number.isFinite(c[k])) c[k] = 0; if (f(c, !!s) === false) return; c.sinds ||= new Date().toISOString().slice(0, 10); fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 }); const q = p + '.' + process.pid; fs.writeFileSync(q, JSON.stringify(c)); try { fs.renameSync(q, p); } catch { try { fs.unlinkSync(q); } catch { } } } catch { } };
  // The plugin's log book (hooks/logboek.ts) keeps part 0 of each day and chat for this hook: what it gave the model, what that cost and what it did.
  // Numbers and kinds only, like the rest of the log book; at most 512 kB a day and chat.
  const logboek = o => { try { const n = Date.now(), dag = new Date(n - new Date(n).getTimezoneOffset() * 6e4).toISOString().slice(0, 10), m = path.join(basis, 'LeanMap/logboek'), p = path.join(m, `${dag}-${naam.slice(0, 8) || 'chat'}-0.jsonl`); fs.mkdirSync(m, { recursive: true, mode: 0o700 }); try { if (fs.statSync(p).size > 524288) return; } catch { } fs.appendFileSync(p, JSON.stringify({ t: new Date(n).toISOString(), d: i.agent_id ? String(i.agent_id).replace(/[^\w-]/g, '').slice(0, 24) || 'a' : 'h', ...o }) + '\n'); } catch { } };
  const kost = (n, wat = 'anders') => { if (!(n > 0)) return; logboek({ k: 'kost', wat, tokens: n }); bij('vast', c => { c.n++; c.inG += n; }); };
  const log = o => { logboek({ ...o, k: 'kaart', wat: o.k }); try { const p = path.join(basis, 'LeanMap/log.jsonl'); fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 }); if (fs.existsSync(p) && fs.statSync(p).size > 2e6) fs.renameSync(p, p + '.old'); fs.appendFileSync(p, JSON.stringify({ t: new Date().toISOString(), s: naam.slice(0, 8), a: String(i.agent_id || '').slice(0, 8), ...o }) + '\n'); } catch { } };
  const skills = () => { let n = 0; const s = path.join(path.dirname(fileURLToPath(import.meta.url)), '../skills'); for (const d of [s, path.join(process.env.CLAUDE_CONFIG_DIR || path.join(thuis, '.claude'), 'skills')]) for (const x of ['kaart', 'lean-browser']) try { n += /^description:(.*)$/m.exec(fs.readFileSync(path.join(d, x, 'SKILL.md'), 'utf8'))[1].length + 25; } catch { } return n; };
  // Which text it was goes in the log book with its length, never the text: the rule at the start of a chat or subagent (on, off, or with the map shut)
  // and the skill list that comes with it, a refused whole chat, a tip.
  const zeg = o => {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: ev, ...o } }));
    const begin = ev === 'SessionStart' || ev === 'SubagentStart', n = (o.additionalContext || o.permissionDecisionReason || '').length, sk = begin ? skills() : 0;
    const wat = begin ? `regel-${ev === 'SessionStart' ? 'start' : 'hulp'}${uit ? '-uit' : kaartUit ? '-dicht' : ''}` : o.permissionDecision === 'deny' ? 'weiger-chat' : 'tip-chat';
    logboek({ k: 'prompt', wat, tekens: n }); if (sk) logboek({ k: 'prompt', wat: 'skill-lijst', tekens: sk });
    kost(tok(n + sk), wat);
  };
  let uit = false; try { uit = fs.readFileSync(path.join(basis, 'LeanMap/off'), 'utf8').trim() === '1'; } catch { } // the switch in the chat
  let kaartUit = false; try { kaartUit = fs.readFileSync(path.join(basis, 'LeanMap/kaartuit'), 'utf8').trim() === '1'; } catch { } // only the map on a long file off (settings page); the rest stays on
  // What the licence and the credit open, as the plugin last wrote it (hooks/register.tsx), and only while a signed credit or licence
  // stands behind it (tegoed.mjs). No file, a bad one or nothing signed: the technique stays shut.
  const open = openVanMap(path.join(basis, 'LeanMap'));
  const mag = f => open.includes(f);
  if (!mag('kaart')) kaartUit = true;
  if (ev === 'SessionStart') try { const d = path.join(basis, 'LeanMap/uit'); for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (/^[\w-]{1,40}\.txt$/.test(n) && Date.now() - fs.statSync(f).mtimeMs > 1728e5) fs.rmSync(f); } } catch { } // own kept outputs older than two days
  if (ev === 'PreToolUse' && i.tool_name === 'Skill' && /^(?:[\w-]+:)?(?:kaart|lean-browser)$/.test(String((i.tool_input || {}).skill))) try { fs.writeFileSync(path.join(os.tmpdir(), 'kaart-skill-' + crypto.createHash('sha1').update(String(i.session_id) + '|' + String(i.agent_id || '') + '|' + i.tool_input.skill).digest('hex').slice(0, 16)), '', { flag: 'wx' }); /* a second load adds nothing */ kost(tok(fs.statSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../skills', String(i.tool_input.skill).replace(/^.*:/, ''), 'SKILL.md')).size), 'skill-' + String(i.tool_input.skill).replace(/^.*:/, '')); } catch { }
  // The task as the person or the calling agent wrote it: only to choose passages, never kept or logged.
  const opdracht = () => { try {
    const tp = String(i.transcript_path || ''), id = String(i.agent_id || ''); if (!/\.jsonl$/.test(tp) || /^[\\/]{2}/.test(tp) || !/^[\w-]{0,64}$/.test(id)) return '';
    const p = !id || path.basename(tp) === `agent-${id}.jsonl` ? tp : path.join(tp.slice(0, -6), 'subagents', `agent-${id}.jsonl`), h = fs.openSync(p, 'r'); let L;
    try { const z = fs.fstatSync(h).size, n = Math.min(z, 1e6), b = Buffer.alloc(n); fs.readSync(h, b, 0, n, z - n); L = b.toString('utf8').split('\n'); } finally { fs.closeSync(h); }
    for (let q = L.length - 1; q >= 0; q--) {
      if (!L[q].includes('"type":"user"')) continue; let j; try { j = JSON.parse(L[q]); } catch { continue; }
      if (j.type !== 'user' || j.isMeta || (j.origin && j.origin.kind !== 'human')) continue;
      const c = j.message && j.message.content, s = (typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x && x.type === 'text').map(x => x.text).join('\n') : '').replace(/<(system-reminder|pasted_content)[^>]*>[\s\S]*?<\/\1>/g, ' ').trim();
      if (s && !/^[<[]/.test(s)) return s.slice(0, 4000);
    }
  } catch { } return ''; };
  const HEEL = /\b(?:lees|lezen|bekijk|controleer|read|review|check)\b.{0,160}?\b(?:helemaal|volledig|geheel|integraal|van begin tot eind|entirely|completely|in full|fully|end to end)\b|\b(?:helemaal|hele|gehele|volledige|complete|whole|entire|full)\s+(?:bestand|tekst|document|dossier|stuk|file|text|article|report)\b|\b(?:samenvat\w*|vat\b.{0,60}\bsamen|vertaal\w*|herschrijf\w*|proeflees|redigeer|summar[iy]\w*|translat\w+|rewrite|proofread)/is;
  // Measured on real chats (1 Dec 2026, 65 cases): a subagent given the map of a file that fits in one Read went on to read 73-89% of it, with overlap and extra rounds: 11% more tokens, not fewer. So for a subagent only a file Read cannot give whole.
  // A long file asked for whole: first part plus the map instead, once per file and agent; the second time it is given whole.
  // The book (LeanMap/rem.json) keeps, per kind of file, main chat (h) or subagent (a) and fits in one Read (k) or not (g): how often the map was given (deel),
  // the tokens of those whole files (voor) and the tokens really read of them: first part, map and every line read afterwards (echt). Numbers only.
  const boek = path.join(basis, 'LeanMap/rem.json'), les = () => { try { const x = JSON.parse(fs.readFileSync(boek, 'utf8')); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
  const leer = (key, d) => { try { const x = les(), y = x[key] && typeof x[key] === 'object' ? x[key] : (x[key] = {}); for (const k of Object.keys(d)) y[k] = (Number(y[k]) || 0) + d[k]; fs.mkdirSync(path.dirname(boek), { recursive: true, mode: 0o700 }); fs.writeFileSync(boek + '.' + process.pid, JSON.stringify(x)); fs.renameSync(boek + '.' + process.pid, boek); } catch { } };
  // Per chat, agent and file that got the map: the lines given so far, so each later read is measured as it really is.
  const merk = f => path.join(os.tmpdir(), 'kaart-deel-' + crypto.createHash('sha1').update([i.session_id, i.agent_id || '', f.toLowerCase()].join('|')).digest('hex').slice(0, 20));
  const stand = m => { try { const x = JSON.parse(fs.readFileSync(m, 'utf8')); return x && Array.isArray(x.r) ? x : null; } catch { return null; } };
  const rem = () => { // learns from what is really read: where more than half of the file is read anyway in 8 or more cases, that kind is left alone
    const t = i.tool_input || {}; if (t.offset !== undefined || t.limit !== undefined || typeof t.file_path !== 'string' || /^[\\/]{2}/.test(t.file_path)) return false;
    const f = path.resolve(typeof i.cwd === 'string' ? i.cwd : '.', t.file_path), s = fs.statSync(f);
    if (!s.isFile() || s.size < (i.agent_id ? 51250 : 36e3) || s.size > 5e6 || !SOORT.test(path.extname(f).toLowerCase()) || /^(?:claude(?:\.local)?|agents|memory|skill|gemini)\.md$/i.test(path.basename(f)) || /[\\/](?:\.claude[\\/](?:projects|skills|agents|plugins)|LeanMap)[\\/]/i.test(f)) return false;
    const m = merk(f), ext = path.extname(f).toLowerCase(), past = s.size <= 51250; // above that Read itself already refuses or cuts
    const key = ext + (i.agent_id ? '|a' : '|h') + (past ? '|k' : '|g'), l0 = les()[key] || {};
    if (fs.existsSync(m)) { const x = stand(m); if (x && !x.toch) { x.toch = 1; fs.writeFileSync(m, JSON.stringify(x)); leer(key, { toch: 1 }); log({ k: 'toch', ext, voor: tok(s.size) }); } return false; }
    try { if (Date.now() - fs.statSync(path.join(os.tmpdir(), 'kaart-gezien-' + crypto.createHash('sha1').update(String(i.session_id) + '|' + fs.realpathSync.native(f).toLowerCase()).digest('hex').slice(0, 20))).mtimeMs < 9e5) { log({ k: 'gezien', ext, voor: tok(s.size) }); return false; } } catch { } // the map was just shown
    // Measured (2 Dec 2026, 4 runs each way): told to read a named document and list what is in it, an agent given the map found 5.5 of 10 points, one given the file 9. So a task that says to read this very file gets it whole.
    const taak = opdracht(), genoemd = new RegExp('\\b(?:lees|lezen|doorlezen|doorlopen|bekijk|bestudeer|analyseer|beoordeel|controleer|read|go through|review|analy[sz]e|study|examine|look at|check)\\b(?!\\s+(?:in|binnen|within)\\b)[^!?\\n]{0,160}' + path.basename(f).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (HEEL.test(taak) || genoemd.test(taak)) { log({ k: 'heel', ext, voor: tok(s.size) }); return false; }
    if (past && l0.deel >= 8 && l0.echt > l0.voor / 2) { log({ k: 'geleerd', ext, voor: tok(s.size) }); return false; }
    const t0 = Date.now(), r = fs.readFileSync(f, 'utf8').split('\n'); let n = 0, c = 0; while (n < r.length && c + r[n].length < 3000) c += r[n++].length + 1;
    let k = ''; try { k = execFileSync(process.execPath, [script, f], { encoding: 'utf8', timeout: 3000, windowsHide: true, env: { ...process.env, KAART_TEL: '0', KAART_MAX: '2300', KAART_WOORDEN: taak.replace(/\S*[\\/]\S*/g, ' ').slice(0, 2000) }, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { }
    const pp = k.indexOf('\nPassages '), pas = pp < 0 ? '' : k.slice(pp); if (pas) k = k.slice(0, pp);
    if (k.length > 2500) k = k.slice(0, Math.max(1500, k.lastIndexOf('\n', 2500), k.lastIndexOf(' · ', 2500))) + `\n(map cut; more: node "${script}" <file>)`;
    const L = Math.min(r.length, 2000), voor = tok(r.slice(0, L).reduce((v, x) => v + x.length + 8, 0)), na = tok(c + n * 7 + k.length + pas.length + 330); // a whole Read gives at most 2000 lines, each with a line number and a tab before it
    if (n < 5 || k.length < 40 || na > voor / 2) { log({ k: 'geen', ext, voor, na, ms: Date.now() - t0 }); return false; } // no map made (too slow, too small a gain): seen in the log
    // counted only when this chat had not read the file before; later reads come off only what was counted (4 Dec 2026: 18,748 tokens came off a map never counted)
    let geteld = false; if (past) { const id = crypto.createHash('sha1').update(fs.realpathSync.native(f).toLowerCase()).digest('hex').slice(0, 12); bij('counter', (c, ch) => { if (ch) { const l = c.files && !Array.isArray(c.files) ? c.files : {}; if (Object.hasOwn(l, id)) return false; l[id] = voor; c.files = l; } c.n++; c.inG += na; c.inZ += voor; geteld = true; }); }
    fs.writeFileSync(m, JSON.stringify({ M: r.length, g: n, past: geteld, key, r: [[1, n]] }));
    leer(key, { deel: 1, voor, echt: na }); log({ k: 'deel', ext, voor, na, past, pas: pas.length, taak: taak.length, ms: Date.now() - t0 });
    // a file that ends in a line break has as many lines as breaks (split gives one empty piece more)
    const ctx = `tokensaver.ai: only lines 1-${n} of ${r.length - (r[r.length - 1] === '' ? 1 : 0)} are shown above. Map of the whole file (L = lines):\n${k}${pas}\nRead the lines you need with offset and limit (several reads in one message), or search. Need everything? Read it again the same way.`;
    logboek({ k: 'prompt', wat: 'kaart', tekens: ctx.length });
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: ev, updatedInput: { ...t, limit: n }, additionalContext: ctx } }));
    return true;
  };
  let besteedUit = ''; try { const b = fs.readFileSync(path.join(basis, 'LeanMap/uitbesteden'), 'utf8').trim(); besteedUit = !mag('uitbesteden') ? '' : b === 'opus' ? 'opus' : b === 'sonnet' || b === '1' ? 'sonnet' : ''; } catch { } // main chat hands bigger jobs to a subagent and checks them (settings page)
  // The chain (keten, beta) has its own instruction for handing work off (keten.ts): while it is on, this sentence is left out, so the main chat never gets two rules that name different models.
  try { if (/^(1|zuinig|gewoon|altijd|auto)$/.test(fs.readFileSync(path.join(basis, 'LeanMap/keten'), 'utf8').trim())) besteedUit = ''; } catch { }
  let beeldKeuze = ''; try { beeldKeuze = fs.readFileSync(path.join(basis, 'LeanMap/beeld'), 'utf8').trim(); } catch { } let beeldAan = mag('beeld') && /^[12]$/.test(beeldKeuze); const beeldHier = m => /fable/.test(m) || (beeldKeuze === '2' && /opus/.test(m)); /* 1: Fable, 2: Fable and Opus */ try { if (JSON.parse(fs.readFileSync(path.join(basis, 'LeanMap/vanzelf.json'), 'utf8')).uit.beeld) beeldAan = false; } catch { } // trial: a file as images (hooks/beeld.ts), main chat only
  // the start rule warns about images when this chat's model gets them; when the start does not say which model (claude -p), whenever the trial is on (each image's header warns as well)
  const beeldBegin = beeldAan && (!String(i.model || '') || beeldHier(String(i.model)));
  let eenControle = ''; try { const c = fs.readFileSync(path.join(basis, 'LeanMap/eencontrole'), 'utf8').trim(); eenControle = mag('eencontrole') && (c === '1' || c === 'auto') ? c : ''; } catch { } // one review per build (settings page): '1' = one, 'auto' = the model judges per build
  const zinAuto = ' When you plan how built work gets checked, in a workflow script or with subagents, judge it per build: small, low-risk work needs no separate review; normal build work gets one independent review; add a second review only for high-risk work (money, security, data that can be lost), when the user asks for it, or to re-check a fix that the first review led to.';
  if (ev === 'PreToolUse' && i.tool_name === 'Read' && !uit && !kaartUit) try { if (rem()) return; } catch { }
  if (ev === 'PreToolUse' && i.tool_name === 'Read') try { // read after (or before) the map: that file saved less or nothing
    const t = i.tool_input || {}, f0 = path.resolve(typeof i.cwd === 'string' ? i.cwd : '.', t.file_path), f = fs.realpathSync.native(f0), z = fs.statSync(f).size, m = merk(f0), x = stand(m);
    if (/[\\/]LeanMap[\\/]uit[\\/]/i.test(f)) kost(tok(Math.min(z, Number.isFinite(t.limit) ? t.limit * 100 : z, 51250)), 'uit-lezen');
    else if (/[\\/](?:kaart|lean-browser)[\\/]SKILL\.md$/i.test(f)) kost(tok(z), 'skill-lezen');
    else if (x) { // this agent got the map of this file: count the lines it reads now and had not been given yet. Lines read twice are not counted twice.
      const R = fs.readFileSync(f, 'utf8').split('\n'), a = Math.max(1, Number.isFinite(t.offset) ? t.offset : 1), b = Math.min(R.length, a + (Number.isFinite(t.limit) ? t.limit : 2000) - 1);
      let bytes = 0, nieuw = 0; for (let q = a; q <= b; q++) if (!x.r.some(y => q >= y[0] && q <= y[1])) { bytes += R[q - 1].length + 8; nieuw++; }
      if (nieuw) {
        const af = tok(bytes), id = crypto.createHash('sha1').update(f.toLowerCase()).digest('hex').slice(0, 12);
        x.r.push([a, b]); x.g = (Number(x.g) || 0) + nieuw; x.keer = (Number(x.keer) || 0) + 1; fs.writeFileSync(m, JSON.stringify(x));
        if (typeof x.key === 'string') leer(x.key, { echt: af, keer: 1 });
        if (x.past) bij('counter', (c, chat) => { if (chat) { const l = c.files && !Array.isArray(c.files) ? c.files : {}; l[id] = (Number(l[id]) || 0) - af; c.files = l; } c.inZ -= af; });
        log({ k: 'later', af, dek: Math.round(100 * x.g / Math.max(1, R.length)), keer: x.keer });
      }
    }
    else if (z > 4000 && z <= 51250) {
      const id = crypto.createHash('sha1').update(f.toLowerCase()).digest('hex').slice(0, 12), deel = tok(Math.min(z, Number.isFinite(t.limit) ? t.limit * 60 : z)); let af = 0;
      bij('counter', (c, chat) => { if (chat) { const l = c.files && !Array.isArray(c.files) ? c.files : {}; if (Object.hasOwn(l, id)) { af = Math.min(deel, l[id]); log({ k: 'later', vraag: deel, af }); if (!af) return false; l[id] -= af; } else if (Number.isFinite(t.limit) || t.offset !== undefined) return false; else l[id] = 0; c.files = l; } c.inZ -= af; });
    }
  } catch { }
  // Trial: after a compaction the stretch it summarized is kept as text that Read gives back as images (geheugen.mjs). Main chat on Fable only: a cheaper model gets large letters and the file would not fit.
  let geheugen = ''; if (ev === 'SessionStart') try { const d = path.join(basis, 'LeanMap/geheugen'); for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (/\.txt$/.test(n) && Date.now() - fs.statSync(f).mtimeMs > 1728e5) fs.rmSync(f); } } catch { }
  if (ev === 'SessionStart' && i.source === 'compact' && !uit) try {
    let gUit = false; try { gUit = fs.readFileSync(path.join(basis, 'LeanMap/geheugenuit'), 'utf8').trim() === '1'; } catch { }
    const tp = String(i.transcript_path || ''), t0 = Date.now(), mag = beeldAan && !gUit && /fable/.test(String(i.model || '')) && /\.jsonl$/.test(tp) && !/^[\/]{2}/.test(tp);
    const g = mag ? maakGeheugen(tp, path.join(basis, 'LeanMap/geheugen'), naam) : null;
    log({ k: 'geheugen', mag, model: String(i.model || '').slice(0, 30), tekens: g ? g.tekens : 0, regels: g ? g.regels : 0, knip: g ? g.knip : 0, ms: Date.now() - t0 });
    if (g) geheugen = ` The conversation before this compaction is kept as text in ${g.pad} (${g.regels} lines: what was said, every tool call and its result${g.knip ? `, long results cut to ${g.knip} characters` : ''}; no thinking). When the summary lacks a detail you need (a name, a number, what was tried and why), Read that file whole, once: it comes back as images of the text, about ${Math.max(1, Math.round(g.tekens / 2.05 * 0.18 / 1000))},000 tokens. Do that before searching the .jsonl transcript.`;
  } catch { }
  if (uit) { if (ev === 'SessionStart' || ev === 'SubagentStart') zeg({ additionalContext: 'The user switched tokensaver.ai off: read files normally, do not use the kaart skill unless asked.' }); }
  // The cost reason stays. 0.60.3 swapped it for "That groups the work, it never shortens it: still read, run and test as much as the task needs" after
  // sphinx-7748 solved 1 of 10 with this rule (0.60.1). The same rule, word for word, then solved 9 of 10 (0.60.2), so that 1 of 10 was the batch, not
  // the rule. Side by side, at the same time and on the same bug: this rule 9 of 10 at $3.48 API value for 10 tries; the 0.60.3 rule 7 of 10 at $4.48
  // (+29%, 4.2 pytest runs per try against 0.7, no better result). On 50 bugs (0.60.2, Opus) this rule solved 46 against 48 without the plugin, 18.8% cheaper.
  else if ((ev === 'SessionStart' || ev === 'SubagentStart') && !kaartUit) zeg({ additionalContext: `Read files with Read, without checking their size first: a long one shows its first lines, a map and the passages that fit the task; then read the other lines you need, all in one message. For Word (.docx), big CSV, JSON or log files, Claude Code chats (.jsonl) and looking things up in a file over 500 lines, use one command: node "${script}" <file> find <word,word> (or <file> alone for the map, <file> 3,5 for parts). Put independent tool calls in one message and chain shell steps in one command: every extra round re-reads the whole chat.${ev === 'SubagentStart' ? ' Wait at most 4 minutes per command and then look again: after 5 minutes your whole context is paid for anew.' : besteedUit ? ' A job of more than a few steps that can be described in a brief (building or changing code from clear requirements, a long search): give it to a subagent (model: "' + besteedUit + '") with a complete brief, then check its result yourself against the requirements and fix only what is wrong, without widening the job. Keep small jobs and decisions here.' : ''}${ev === 'SessionStart' && eenControle ? (eenControle === 'auto' ? zinAuto : ' When you plan how built work gets checked, in a workflow script or with subagents: one independent review per build. A second or later review of the same work (counter-reading, second reading, after-test, final check) found nothing more in a trial: add one only when the user asks for it, or to re-check a fix that the first review led to.') : ''}${ev === 'SessionStart' && beeldBegin ? ' A Read of a whole text or code file may come back as images of the text (far fewer tokens); a character in an image can be misread without a sign, so before you edit, quote or rely on an exact number or name, Read those lines with offset and limit, or Read the file once more to get it as text. The tool mcp__tokensaver-ai__beeld gives any text file as images on request.' : ''}${geheugen}` });
  else if (ev === 'SessionStart' || ev === 'SubagentStart') { const z = `${besteedUit && ev === 'SessionStart' ? 'A job of more than a few steps that can be described in a brief (building or changing code from clear requirements, a long search): give it to a subagent (model: "' + besteedUit + '") with a complete brief, then check its result yourself against the requirements and fix only what is wrong, without widening the job. Keep small jobs and decisions here.' : ''}${ev === 'SessionStart' && eenControle ? (eenControle === 'auto' ? zinAuto : ' When you plan how built work gets checked, in a workflow script or with subagents: one independent review per build. A second or later review of the same work found nothing more in a trial: add one only when the user asks for it, or to re-check a fix that the first review led to.') : ''}${ev === 'SessionStart' && beeldBegin ? ' A Read of a whole text or code file may come back as images of the text (far fewer tokens); before you edit, quote or rely on an exact number or name, Read those lines as text. The tool mcp__tokensaver-ai__beeld gives any text file as images on request.' : ''}${geheugen}`.trim(); if (z) zeg({ additionalContext: z }); } // the map is shut (no credit, or off on the settings page): only what is still open
  else if (ev === 'PreToolUse' && i.tool_name === 'Read' && !kaartUit) { // a search (Grep) in a chat gets its tip in the plugin itself (register.tsx): no node process per search
    const t = i.tool_input || {}, p = t.file_path;
    if (typeof p === 'string' && p && !/^[\\/]{2}/.test(p)) {
      const f = path.resolve(typeof i.cwd === 'string' ? i.cwd : '.', p), s = fs.statSync(f), ext = path.extname(f).toLowerCase();
      if (s.isFile()) {
        const heel = t.offset === undefined && t.limit === undefined, chat = ext === '.jsonl' && /[\\/]\.claude[\\/]projects[\\/]/i.test(f);
        if (chat && heel && s.size > 200e3) zeg({ permissionDecision: 'deny', permissionDecisionReason: `This chat is too long to read whole. Run ${hoe}. A part with offset and limit is still allowed.` });
      }
    }
  }
} catch { } };
start();
