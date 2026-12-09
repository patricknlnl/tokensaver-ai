/* Lean browser for coding agents. Uses the Edge or Chrome already on this computer, with its own empty profile.
   Several steps per call, separated by +  See SKILL.md. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let argv = process.argv.slice(2);
// All steps given as one quoted argument: split it as a shell would, so both ways of calling work.
if (argv.length === 1 && argv[0].trim().includes(" ")) argv = (argv[0].match(/"[^"]*"|[^ ]+/g) || []).map(x => x.length > 1 && x[0] === String.fromCharCode(34) && x.at(-1) === x[0] ? x.slice(1, -1) : x);
const PROEF = argv[0] === '--hidden' && !!argv.shift();           // invisible window, separate throwaway profile
const BASIS = process.platform === 'win32' ? process.env.LOCALAPPDATA : process.platform === 'darwin' ? path.join(os.homedir(), 'Library/Application Support') : path.join(os.homedir(), '.local/share');
const THUIS = path.join(BASIS, 'LeanBrowser'), MAP = path.join(THUIS, PROEF ? 'hidden' : 'visible');
// The desktop app from the Windows Store gets its own copy of this folder from Windows; a terminal sees the plain one. When the app's copy exists, every surface uses it, so the credit, the settings and the counters are the same in both.
const pakket = b => { const p = path.join(b, 'Packages/Claude_pzs8sxrjxfjjc/LocalCache/Local'); return process.platform === 'win32' && fs.existsSync(path.join(p, 'LeanMap')) ? p : b; };
{ let open = []; try { open = (await import('../../../hooks/tegoed.mjs')).openVanMap(path.join(pakket(BASIS || ''), 'LeanMap')); } catch { } // written by the plugin: what the licence and the credit open; counts only with a signed credit or licence beside it
  if (!Array.isArray(open) || !open.includes('browser')) { console.log('tokensaver.ai: the lean browser needs credit (none left, or no licence on this computer). Use another browser tool. Credit: https://api.tokensaver.ai/buy'); process.exit(0); } }
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium'].find(f => fs.existsSync(f));
/* No built-in site list: the user and the coding tool decide. Optional file settings.json, written by the USER:
   { "allow": ["example.com"], "block": ["bank.example"], "uploadDir": "C:/work/uploads" }   A name also covers its subdomains. */
let INST = {};
try { INST = JSON.parse(fs.readFileSync(path.join(THUIS, 'settings.json'), 'utf8')); if (!INST || typeof INST !== 'object' || Array.isArray(INST)) throw 0; }
catch (e) { if (e.code !== 'ENOENT') { console.log('ERROR: settings.json is not valid; ask the user to fix it'); process.exit(1); } INST = {}; }
for (const k of ['allow', 'block']) if (INST[k] !== undefined && !(Array.isArray(INST[k]) && INST[k].every(x => typeof x === 'string'))) { console.log('ERROR: settings.json: ' + k + ' must be a list of names'); process.exit(1); }
const GEOPEND = path.join(MAP, 'opened.json');                    // sites opened by name since the browser started
const geopend = () => { try { return JSON.parse(fs.readFileSync(GEOPEND, 'utf8')); } catch { return []; } };
const kaal = h => h.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
const site = u => { const x = new URL(u); return kaal(x.hostname) + (x.port ? ':' + x.port : ''); };
const past = (h, l) => l.some(n => { n = kaal(n); return h === n || h.endsWith('.' + n); });
const waarom = u => {                                             // '' = may be opened
  let x; try { x = new URL(u); } catch { return 'not a full address (use https://...)'; }
  if (!/^https?:$/.test(x.protocol)) return x.protocol === 'file:' ? 'only http and https pages: serve the folder of this file on 127.0.0.1 on a port of your own choice, then open that address' : 'only http and https pages';
  if (x.username || x.password) return 'no password in the address';
  const h = kaal(x.hostname);
  if (past(h, INST.block || [])) return 'blocked by the user: ' + h;
  if (INST.allow && INST.allow.length && !past(h, INST.allow)) return 'not on the list of the user: ' + h;
  return '';
};
const mag = u => !waarom(u) && geopend().includes(site(u));
const TEL = path.join(THUIS, 'counter.json');
const TELC = path.join(THUIS, 'counter-' + (process.env.CLAUDE_CODE_SESSION_ID || 'day' + new Date().toISOString().slice(0, 10)).replace(/[^\w-]/g, '').slice(0, 40) + '.json');
// Compared with what the normal browser tools really returned (median of 730 calls in this user's own chats, Nov 2026): one round of steps
// 747 tokens without and 1090 with one screenshot, page text 1429, find 187, navigate 147. A failed call saves nothing.
// Output: the same steps typed as one browser_batch. Both sides at 2.05 characters per token (measured on 1498 tool results).
const GEWOON = { ronde: 747, beeld: 1090, tekst: 1429, zoek: 187, open: 147 };
const teltok = x => Math.ceil(x / 2.05);
const tellen = (stappen, argv, tekst, goed, auto) => {
  const g = teltok(tekst.length) + 15, s = n => stappen.filter(x => n.includes(x[0])), vrij = x => x.slice(1).join(' ').length; // 15: wrapper of one tool result
  const look = auto || s(['see', 'map', 'block']).length > 0, t = s(['text']), r = s(['read']), zoek = t.filter(x => x[1]).length + r.filter(x => x[2]).length, heel = t.length + r.length - zoek;
  const deel = heel * GEWOON.tekst + zoek * GEWOON.zoek, z = !goed ? 0 : deel + (look ? GEWOON.ronde : deel ? 0 : s(['open']).length ? GEWOON.open : g), b = look && goed ? GEWOON.beeld - GEWOON.ronde : 0;
  const VORM = { open: 38, click: 66, fill: 55, see: 31, map: 31, block: 31, text: 35, wait: 54, errors: 58, photo: 54, read: 74, stop: 38, where: 31 };
  let json = 14; for (const x of stappen) json += (VORM[x[0]] ?? x.join(' ').length) + (['open', 'fill', 'read'].includes(x[0]) || (x[0] === 'text' && x[1]) ? vrij(x) : 0) + 1; if (auto) json += 32;
  const ug = teltok((process.argv[1] || '').length + argv.join(' ').length + 8 + 70); // 70: wrapper and description of the command
  telBij({ inG: g, inZ: z, inB: b, uitG: ug, uitZ: goed ? teltok(json) : 0 });
};
const telBij = d => {
  const p = f => { let c; try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { c = {}; } for (const k of ['inG', 'inZ', 'inB', 'uitG', 'uitZ']) c[k] = (Number.isFinite(c[k]) ? c[k] : 0) + d[k]; c.n = (Number.isFinite(c.n) ? c.n : 0) + 1; c.sinds ||= new Date().toISOString().slice(0, 10); fs.mkdirSync(THUIS, { recursive: true }); fs.writeFileSync(f, JSON.stringify(c)); return c; };
  try { p(TELC); fs.writeFileSync(path.join(THUIS, 'counter.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="5"><title>Tokens saved</title><body style="font:20px system-ui;margin:40px">' + telRegel(p(TEL))); } catch { }
};
const telLees = () => { try { return JSON.parse(fs.readFileSync(TEL, 'utf8')); } catch { return { inG: 0, inZ: 0, uitG: 0, uitZ: 0, n: 0, sinds: new Date().toISOString().slice(0, 10) }; } };
const telRegel = t => { const f = x => Math.round(x || 0).toLocaleString('en-US'); return `tokens saved against the normal browser tools (measured medians): input ${f(t.inZ - t.inG)} without screenshots, ${f(t.inZ - t.inG + (t.inB || 0))} with one per round; output ${f(t.uitZ - t.uitG)}; ${t.n} calls since ${t.sinds}`; };
/* Log: one line per step, on this computer only. Site name, step, time, result. Never: typed values, page text, search words, full addresses. */
const LOGF = path.join(THUIS, 'log.jsonl'), RUN = Math.random().toString(36).slice(2, 6);
const logZet = o => { try { fs.mkdirSync(THUIS, { recursive: true }); if (fs.existsSync(LOGF) && fs.statSync(LOGF).size > 1e6) fs.renameSync(LOGF, LOGF + '.old'); fs.appendFileSync(LOGF, JSON.stringify({ t: new Date().toISOString(), run: RUN, hidden: PROEF || undefined, ...o }) + '\n'); } catch { } };
const foutKort = m => m.startsWith('the page moved to another site') || m.startsWith('number ') || /^\d+ matches/.test(m) ? m.split('. ')[0] : m.split(/[:(\n"']/)[0].trim().slice(0, 80);
const logLees = () => [LOGF + '.old', LOGF].flatMap(f => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).flatMap(r => { try { return [JSON.parse(r)]; } catch { return []; } }); } catch { return []; } });
const slaap = ms => new Promise(r => setTimeout(r, ms));

/* Read an address without a browser: asks for Markdown first, otherwise takes the main text from the HTML. No cookies, no scripts. */
async function lezen(adres, zoek) {
  let u = adres, r;
  for (let i = 0; i < 4; i++) {
    const nee = waarom(u); if (nee) throw new Error(nee);
    r = await fetch(u, { redirect: 'manual', headers: { Accept: 'text/markdown, text/html;q=0.8, text/plain;q=0.7' }, signal: AbortSignal.timeout(20000) });
    if (r.status < 300 || r.status > 399 || !r.headers.get('location')) break;
    const n = new URL(r.headers.get('location'), u).href;
    if (site(n) !== site(u)) throw new Error('the page moved to another site: ' + new URL(n).origin + '. Not read. Use read ' + new URL(n).origin + ' if the task needs it');
    u = n;
  }
  if (!r.ok) throw new Error('status ' + r.status);
  const soort = r.headers.get('content-type') || ''; if (!/text\/|json|xml/.test(soort)) throw new Error('not text: ' + soort.slice(0, 40));
  let rauw = ''; const lz = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await lz.read(); if (done) break; rauw += dec.decode(value, { stream: true }); if (rauw.length > 3e6) { await lz.cancel(); break; } }
  let t = rauw;
  if (zoek && zoek.split(' ')[0] === '@data') { // gegevens waarmee de pagina zichzelf vult (JSON-LD, Next.js)
    const z = zoek.slice(5).trim().toLowerCase(), uitD = [], gez = new Set();
    const plat = (v, k, d) => { if (uitD.length > 400 || d > 9) return; if (v && typeof v === 'object') Object.entries(v).forEach(([n, x]) => plat(x, Array.isArray(v) ? k : k ? k + '.' + n : n, d + 1)); else if (v !== null && v !== '' && !/^@(context|id)|\.@id$/.test(k)) { const r = k + ': ' + String(v).replace(/\s+/g, ' ').slice(0, 200); if (!gez.has(r) && (!z || r.toLowerCase().includes(z))) { gez.add(r); uitD.push(r); } } };
    for (const m of rauw.matchAll(/<script\b[^>]*(?:application\/ld\+json|id=["']?__NEXT_DATA__)[^>]*>([\s\S]*?)<\/script>/gi)) try { plat(JSON.parse(m[1]), '', 0); } catch { }
    const r = uitD.slice(0, 40).join('\n').slice(0, 3000); return { t: r ? r + (uitD.length > 40 ? `\n(${uitD.length - 40} more: read <address> @data <word>)` : '') : '(no data in this page' + (z ? ' with that word' : '') + ')', vol: rauw.length };
  }
  if (/html/.test(soort)) {
    const kop = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(t) || [])[1] || '';
    t = t.replace(/<!--[\s\S]*?-->|<(script|style|noscript|svg|template|head|nav|footer|aside|form|iframe)\b[\s\S]*?<\/\1>/gi, ' ');
    const m = /<main\b[\s\S]*<\/main>/i.exec(t) || /<article\b[\s\S]*<\/article>/i.exec(t); if (m && m[0].length > 400) t = m[0];
    t = '# ' + kop + '\n' + t.replace(/<h([1-6])\b[^>]*>/gi, (_, n) => '\n' + '#'.repeat(+n) + ' ').replace(/<li\b[^>]*>/gi, '\n- ').replace(/<(?:br|p|div|tr|section|\/h\d)\b[^>]*>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, ' ');
    const E = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', eacute: 'é', euml: 'ë', rsquo: '’', ndash: '–', mdash: '—', hellip: '…' };
    t = t.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (h, d, x, n) => { try { return d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : E[n] ?? h; } catch { return h; } });
  }
  const l = t.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x && !/^[-#|\s]*$/.test(x)); let uit;
  if (/html/.test(soort) && l.join('').length < 250 && rauw.length > 1500) l.push('(this page fills itself with JavaScript: try read <address> @data, or open <address> + map)');
  const dl = []; for (const x of l) { if (/^#{1,4} /.test(x) || !dl.length) dl.push([x]); else dl.at(-1).push(x); } // hoofdstukken
  if (/^#\d+(,#?\d+)*$/.test(zoek || '')) uit = zoek.split(',').map(x => { const d = dl[x.replace('#', '') - 1]; return d ? d.join('\n').slice(0, 4000) : 'no chapter ' + x; }).join('\n');
  else if (zoek && zoek !== 'all') { const z = zoek.toLowerCase(), h = l.filter(x => x.toLowerCase().includes(z)).slice(0, 15).map(x => x.slice(0, 250)); uit = h.length ? h.join('\n') : '(not found)'; }
  else {
    uit = l.join('\n');
    if (!zoek && uit.length > 1500 && dl.length > 2) uit = dl.slice(0, 50).map((d, i) => '#' + (i + 1) + ' ' + d[0].replace(/^#+ /, '').slice(0, 70) + ' (' + d.slice(1).join(' ').length + ')').join(' · ') + (dl.length > 50 ? ` (+${dl.length - 50}: read <address> <word>)` : '') + '\n(text: read <address> "#nr,#nr")';
    else if (uit.length > 4000) uit = uit.slice(0, 4000) + `\n(${uit.length - 4000} more characters: read <address> <word>)`;
  }
  return { t: (/markdown/.test(soort) ? '[markdown] ' : '') + uit, vol: rauw.length };
}

async function poort(starten) {
  const f = path.join(MAP, 'DevToolsActivePort');
  const lees = async () => { try { const p = fs.readFileSync(f, 'utf8').split('\n')[0].trim(); await (await fetch(`http://127.0.0.1:${p}/json/version`)).json(); return p; } catch { return null; } };
  let p = await lees();
  if (p || !starten) return p;
  if (!EDGE) throw new Error('no Edge or Chrome found on this computer');
  fs.mkdirSync(MAP, { recursive: true }); fs.rmSync(f, { force: true }); fs.rmSync(GEOPEND, { force: true });
  const a = [`--user-data-dir=${MAP}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions'];
  if (PROEF) a.push('--headless=new', '--window-size=1200,900');
  spawn(EDGE, [...a, 'about:blank'], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 60 && !p; i++) { await slaap(250); p = await lees(); }
  if (!p) throw new Error('the browser does not start');
  return p;
}

function verbind(ws) {
  return new Promise((ok, nok) => {
    let luister = null; const s = new WebSocket(ws), wacht = new Map(), dialogen = [], st = { laadt: null }; let n = 0;
    s.onerror = () => nok(new Error('no connection'));
    s.onmessage = e => {
      const m = JSON.parse(e.data); if (luister && m.method) luister(m);
      if (m.id) { const w = wacht.get(m.id); wacht.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); }
      else if (m.method === 'Page.frameStartedLoading') st.laadt = m.params.frameId;
      else if (m.method === 'Page.frameStoppedLoading') { if (st.laadt === m.params.frameId) st.laadt = null; }
      else if (m.method === 'Page.javascriptDialogOpening') { dialogen.push((m.params.type === 'alert' ? 'shown: ' : 'declined: ') + m.params.message); c('Page.handleJavaScriptDialog', { accept: m.params.type === 'alert' }).catch(() => {}); }
    };
    const c = (method, params = {}) => new Promise((a, b) => { const id = ++n; wacht.set(id, [a, b]); s.send(JSON.stringify({ id, method, params })); });
    s.onopen = () => ok({ c, dialogen, st, op: f => { luister = f; }, sluit: () => s.close() });
  });
}

/* Draait afgezonderd van de scripts van de pagina zelf. */
function inPagina(opdracht, arg) {
  const NB = globalThis.__nb || (globalThis.__nb = { els: [], nr: new Map(), vorig: null });
  const kort = (s, m) => { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length > m ? s.slice(0, m) + '…' : s; };
  const zicht = e => e.checkVisibility({ visibilityProperty: true }) && (e.type === 'file' || e.getClientRects().length > 0);
  const naam = e => {
    const l = e.getAttribute('aria-label') || (e.labels && e.labels[0] && e.labels[0].innerText) || (e.matches('input[type=submit],input[type=button]') ? e.value : '') || (e.matches('select,input,textarea') ? '' : e.innerText) || e.title || e.placeholder || (e.querySelector && e.querySelector('img') && e.querySelector('img').alt) || e.name || '';
    return kort(l, 60);
  };
  // Ook in open shadow DOM en in iframes van dezelfde herkomst. Een iframe van een andere site blijft dicht: die gaat open met frame <site>.
  const binnen = e => { if (e.shadowRoot) return e.shadowRoot; if (e.tagName === 'IFRAME' && zicht(e)) try { return e.contentDocument && e.contentDocument.body ? e.contentDocument : null; } catch { } return null; };
  const alles = (kies, wortel = document, uit = []) => { for (const e of wortel.querySelectorAll('*')) { if (e.matches(kies)) uit.push(e); const b = binnen(e); if (b) alles(kies, b, uit); } return uit; };
  if (opdracht === 'see') {
    const kies = 'a[href],button,summary,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=checkbox],[contenteditable=true],h1,h2,h3,[role=alert],[role=status],.notice,.error';
    const regels = [], menu = [];
    for (const e of alles(kies)) {
      if (!zicht(e) || (e.tabIndex < 0 && /INPUT|TEXTAREA/.test(e.tagName) && e.closest('[aria-hidden=true]'))) continue;
      const t = e.tagName;
      if (/^H\d$/.test(t)) { const x = kort(e.innerText, 90); if (x) regels.push('#'.repeat(+t[1]) + ' ' + x); continue; }
      if (e.matches('[role=alert],[role=status],.notice,.error')) { const x = kort(e.innerText, 160); if (x) regels.push('! ' + x); continue; }
      let nr = NB.nr.get(e);
      if (nr === undefined) { nr = NB.els.push(e) - 1; NB.nr.set(e, nr); }
      const n = naam(e); if (!n && t === 'A') continue;
      let r = nr + ' ' + (t === 'A' ? 'link' : t === 'SELECT' ? 'select' : t === 'TEXTAREA' ? 'textarea' : t === 'INPUT' ? e.type : 'button') + ' ' + n;
      if (e.type === 'checkbox' || e.type === 'radio') { const g = e.closest('fieldset,[role=radiogroup],[role=group]'), q = e.type === 'radio' && g && (g.querySelector('legend')?.innerText || g.getAttribute('aria-label')); if (q) r += ' (' + kort(q, 60) + ')'; r += e.checked ? ' [x]' : ' [ ]'; }
      else if (e.type === 'password') r += e.value ? ' =(filled)' : '';
      else if (t === 'SELECT') r += ' =' + kort(e.selectedOptions[0] && e.selectedOptions[0].text, 30);
      else if ((t === 'INPUT' && !/submit|button|file/.test(e.type)) || t === 'TEXTAREA') r += e.value ? ' =' + kort(e.value, 40) : '';
      if (e.disabled) r += ' (disabled)';
      (/^(A|BUTTON)$/.test(t) && e.closest('header,nav,footer,[role=navigation],[role=banner],[role=contentinfo],#wpadminbar') ? menu : regels).push(r);
    }
    if (arg === ' basis') { NB.basis = regels; return {}; }
    if (arg === ' diff') {                                        // alleen wat er door de stap veranderde, ook als de pagina nieuw is
      const oud = new Set(NB.basis || []), l = regels.filter(r => !oud.has(r)), vast = !!NB.basis; NB.basis = null;
      return { vol: regels.join('\n').length, t: (vast ? '' : location.pathname + ' | ' + kort(document.title, 60) + '\n') + (l.length ? l.slice(0, 12).map(r => '+' + r).join('\n') + (l.length > 12 ? `\n(${l.length - 12} more: see)` : '') : 'ok, nothing visible changed') };
    }
    const kop = location.pathname + ' | ' + kort(document.title, 60) + (menu.length ? ' | menu: ' + menu.length + ' (see menu)' : '');
    const max = 50, vorig = NB.vorig; let uit = regels;
    if (arg === 'menu') uit = menu;
    else if (arg && arg !== 'all') { const z = arg.toLowerCase(); uit = regels.concat(menu).filter(r => r.toLowerCase().includes(z)); }
    else if (vorig && arg !== 'all') {
      const oud = new Set(vorig), nieuw = new Set(regels);
      uit = regels.filter(r => !oud.has(r)).map(r => '+' + r);
      const nrs = new Set(regels.map(r => r.split(' ')[0])), weg = vorig.filter(r => !nieuw.has(r) && /^\d+ /.test(r)).map(r => r.split(' ')[0]).filter(n => !nrs.has(n));
      if (weg.length) uit.push('gone: ' + weg.join(' '));
      if (!uit.length) uit = ['(nothing changed)'];
    }
    let weggelaten = 0;
    if (uit.length > max && arg !== 'menu') { let over = uit.length - max; uit = uit.slice().reverse().filter(r => !(over > 0 && /^\+?\d+ link /.test(r) && (over--, weggelaten++, true))).reverse(); }
    if (!arg || arg === 'all') { const gezien = new Set([...(arg ? [] : vorig || []), ...uit.slice(0, max).map(r => vorig && !arg ? r.replace(/^\+/, '') : r)]); NB.vorig = regels.filter(r => gezien.has(r)); }
    return { vol: [kop].concat(regels, menu).join('\n').length, t: [kop, ...uit.slice(0, max), ...(uit.length > max || weggelaten ? [`(${Math.max(0, uit.length - max) + weggelaten} more lines: see <word>)`] : [])].join('\n') };
  }
  if (opdracht === 'map' || opdracht === 'block') {               // kaart: tekstblokken (inhoud op afroep), formulieren, knoppen, links
    const nr = e => { let n = NB.nr.get(e); if (n === undefined) { n = NB.els.push(e) - 1; NB.nr.set(e, n); } return n; };
    const root = document.querySelector('main') || document.body, buiten = 'header,nav,footer,[role=navigation],[role=banner],[role=contentinfo]', zien = new Map();
    const ok = e => { if (!zien.has(e)) zien.set(e, zicht(e) && !e.closest('script,style,noscript,svg,button,select,textarea,[aria-hidden=true]') && !(root === document.body && e.closest(buiten))); return zien.get(e); };
    const bl = [{ k: '', r: [], e: new Set() }]; let blok = null;
    const stukken = function* (wt) { const d = wt.ownerDocument || wt, lp = d.createTreeWalker(wt, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); while (lp.nextNode()) { const n = lp.currentNode; if (n.nodeType === 3) yield n; else { const b = binnen(n); if (b) yield* stukken(b); } } };
    for (const tn of stukken(root)) {
      const p = tn.parentElement || (tn.getRootNode().host), x = tn.data.replace(/\s+/g, ' '); if (!p || !x.trim() || !ok(p)) continue;
      const h = p.closest('h1,h2,h3,h4');
      if (h) { const b = bl.at(-1); if (b.h === h) b.k += x; else bl.push({ k: x, h, r: [], e: new Set() }); continue; }
      const b = bl.at(-1), v = p.closest('p,li,td,th,dd,dt,pre,blockquote,div,section,article,figcaption,label') || root, l = p.closest('a[href]');
      if (l) b.e.add(l);
      if (v === blok && b.r.length) b.r[b.r.length - 1] += x; else b.r.push(x); blok = v;
    }
    const blokken = bl.filter(b => b.k.trim() || b.r.join('').trim().length > 20).map(b => ({ k: kort(b.k, 70) || '(start)', t: b.r.map(x => x.trim()).filter(Boolean).join('\n'), l: [...b.e] }));
    const link = e => { const n = naam(e); return n ? nr(e) + ' ' + kort(n, 40) : ''; }, vol = document.documentElement.innerText.length;
    if (opdracht === 'block') {
      const uit = String(arg).split(',').map(n => { const b = blokken[+n - 1]; if (!b) return 'no block ' + n; const lk = b.l.filter(zicht).map(link).filter(Boolean); return '# ' + b.k + '\n' + (b.t.length > 4000 ? b.t.slice(0, 4000) + '…' : b.t) + (lk.length ? '\nlinks: ' + lk.slice(0, 20).join(' · ') + (lk.length > 20 ? ` (+${lk.length - 20})` : '') : ''); });
      return { vol, t: uit.join('\n') };
    }
    const z = arg && arg !== 'links' ? String(arg).toLowerCase() : '';
    const uit = [location.pathname + ' | ' + kort(document.title, 60)];
    const ll = [], gez = new Set(); let menu = 0;
    for (const e of alles('a[href]')) { if (!zicht(e)) continue; if (e.closest(buiten)) { menu++; if (!z) continue; } const s = kort(naam(e), 40); if (!s || gez.has(s + e.href) || (z && !s.toLowerCase().includes(z))) continue; gez.add(s + e.href); ll.push(e); }
    const toon = (l, m) => l.slice(0, m).map(link).join(' · ');
    if (arg === 'links') { uit.push(toon(ll, 80) + (ll.length > 80 ? ` (+${ll.length - 80}: map <word>)` : '')); return { vol, t: uit.join('\n') }; }
    const bk = blokken.map((b, i) => [b, i + 1]).filter(([b]) => !z || (b.k + b.t).toLowerCase().includes(z));
    if (bk.length) uit.push('text: ' + bk.slice(0, 40).map(([b, i]) => 'T' + i + ' ' + b.k + (b.t.length ? ' (' + b.t.length + ')' : '')).join(' · ') + (bk.length > 40 ? ` (+${bk.length - 40}: map <word>)` : ''));
    if (!z) {
      const veld = 'input:not([type=hidden]),select,textarea,button,[contenteditable=true]', inF = new Set();
      const een = e => { const n = naam(e), T = e.tagName, s = T === 'BUTTON' || /^(submit|button|image)$/.test(e.type) ? '' : T === 'SELECT' ? 'select ' : T === 'TEXTAREA' ? 'textarea ' : T === 'INPUT' ? e.type + ' ' : ''; return nr(e) + ' ' + s + kort(n, 40) + (/^(checkbox|radio)$/.test(e.type) ? (e.checked ? ' [x]' : ' [ ]') : e.type === 'password' ? (e.value ? ' =(filled)' : '') : s && e.value ? ' =' + kort(T === 'SELECT' ? (e.selectedOptions[0] || {}).text : e.value, 25) : '') + (e.required ? '*' : '') + (e.disabled ? ' (off)' : ''); };
      alles('form').filter(zicht).forEach((f, i) => { const v = [...f.querySelectorAll(veld)].filter(zicht); v.forEach(x => inF.add(x)); if (v.length) uit.push('form ' + kort(f.getAttribute('aria-label') || f.getAttribute('name') || String(i + 1), 30) + ': ' + v.slice(0, 25).map(een).join(' · ') + (v.length > 25 ? ` (+${v.length - 25}: see <word>)` : '')); });
      const kn = alles(veld + ',summary,[role=button],[role=tab],[role=checkbox]').filter(e => zicht(e) && !inF.has(e) && naam(e) && !(e.tabIndex < 0 && e.closest('[aria-hidden=true]')));
      if (kn.length) uit.push('buttons: ' + kn.slice(0, 30).map(een).join(' · ') + (kn.length > 30 ? ` (+${kn.length - 30}: see <word>)` : ''));
      for (const e of alles('[role=alert],[role=status],.notice,.error')) if (zicht(e) && e.innerText.trim()) uit.push('! ' + kort(e.innerText, 160));
    }
    if (ll.length) uit.push('links: ' + (z || ll.length <= 12 ? toon(ll, 40) : ll.length + ' (map links, or map <word>)'));
    const fr = z ? [] : alles('iframe').filter(e => { const r = e.getBoundingClientRect(); return zicht(e) && !binnen(e) && /^https?:/.test(e.src) && r.width > 120 && r.height > 60; }).map(e => { const u = new URL(e.src); return kort(u.host + u.pathname, 90); });
    if (fr.length) uit.push('frames of other sites (not read; frame <site> opens one): ' + fr.slice(0, 5).join(' · '));
    if (menu && !z) uit.push('menu: ' + menu + ' (see menu)');
    return { vol, t: uit.join('\n') };
  }
  if (opdracht === 'leeg') return (document.body ? document.body.innerText : '').trim().length < 2 && !alles('input:not([type=hidden]),button,select,textarea,a[href],img,canvas,video,iframe,svg').some(zicht);
  if (opdracht === 'frames') return alles('iframe').filter(e => !binnen(e) && /^https?:/.test(e.src)).slice(0, 50).map(e => ({ u: e.src, t: kort(e.title || e.name, 40), zicht: zicht(e), ref: !/no-referrer$|same-origin/.test(e.referrerPolicy || (document.querySelector('meta[name=referrer]') || {}).content || '') }));
  if (opdracht === 'text') {
    const b = document.querySelector('main,#page-content,#wpbody-content,article') || document.body;
    const r = b.innerText.split('\n').map(x => x.trim()).filter(Boolean);
    const vol = b.innerText.length;
    if (!arg) return { vol, t: kort(r.join(' / '), 2500) };
    const z = arg.toLowerCase(), hit = r.filter(x => x.toLowerCase().includes(z)).slice(0, 15).map(x => kort(x, 250));
    return { vol, t: hit.length ? hit.join('\n') : '(not found)' };
  }
  if (opdracht === 'heeft') { const z = arg.toLowerCase(), kijk = d => (d.body ? d.body.innerText : [...d.children].filter(x => !/^(STYLE|SCRIPT)$/.test(x.tagName)).map(x => x.innerText || '').join(' ')).toLowerCase().includes(z) || [...d.querySelectorAll('*')].some(e => { const b = binnen(e); return b && kijk(b); }); return kijk(document); }
  if (!/^\d+$/.test(arg.nr)) {                                  // naam in plaats van nummer
    const z = String(arg.nr).replace(/\s+/g, ' ').trim().toLowerCase(), veld = opdracht === 'vul' ? 'input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea,[contenteditable=true]' : 'a[href],button,summary,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=checkbox]';
    const l = alles(veld).filter(zicht).map(x => [x, naam(x).toLowerCase()]);
    let k = l.filter(x => x[1] === z); if (!k.length) k = l.filter(x => x[1].startsWith(z)); if (!k.length) k = l.filter(x => x[1].includes(z));
    if (!k.length || !z) return { fout: 'no such name' };
    const nrs = k.map(x => { let n = NB.nr.get(x[0]); if (n === undefined) { n = NB.els.push(x[0]) - 1; NB.nr.set(x[0], n); } return n; });
    if (k.length > 1) return { fout: k.length + ' matches: ' + k.slice(0, 6).map((x, i) => nrs[i] + ' ' + kort(x[1], 30)).join(', ') + '. Use a number' };
    arg.nr = nrs[0];
  }
  const e = NB.els[+arg.nr];
  if (!e || !e.isConnected) return { fout: `number ${arg.nr} is gone; run see first` };
  if (opdracht === 'plek') {
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = e.getBoundingClientRect(); let x = r.x + r.width / 2, y = r.y + r.height / 2; const t = e.getRootNode().elementFromPoint(x, y);
    if (e.disabled) return { fout: 'is disabled' };
    if (!t || !(e.contains(t) || t.contains(e) || (e.labels && [...e.labels].some(l => l.contains(t))))) return { fout: `number ${arg.nr} is covered` };
    for (let v = e.ownerDocument.defaultView; v !== window; v = v.parent) { const f = v.frameElement, q = f.getBoundingClientRect(); x += q.x + f.clientLeft; y += q.y + f.clientTop; const b = f.getRootNode().elementFromPoint(x, y); if (b !== f) return { fout: `number ${arg.nr} is covered` }; }
    return { x, y };
  }
  if (opdracht === 'vul') {
    if (e.type === 'password') return { fout: 'the user types passwords; ask the user' };
    if (e.type === 'file') return { fout: 'use upload' };
    e.focus();
    if (e.tagName === 'SELECT') {
      const o = [...e.options].find(o => o.text.trim() === arg.waarde || o.value === arg.waarde);
      if (!o) return { fout: 'choices: ' + [...e.options].slice(0, 20).map(o => o.text.trim()).join(' | ') };
      e.value = o.value;
    } else if (e.isContentEditable) e.textContent = arg.waarde;
    else if (!('value' in e)) return { fout: 'not a field' };
    else Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, arg.waarde);
    e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
    return !e.isContentEditable && e.value !== arg.waarde && e.tagName !== 'SELECT' ? { fout: 'the field did not take the value' } : {};
  }
  if (opdracht === 'element') return e;
}

const stappen = [[]];
for (const a of argv) a === '+' ? stappen.push([]) : stappen.at(-1).push(a);

/* Recipes: a fixed list of steps under a name. Runs without any thinking by the model. {1} {2} are filled in when it runs. */
const RECF = path.join(THUIS, 'recipes.json');
const recepten = () => { try { const r = JSON.parse(fs.readFileSync(RECF, 'utf8')); return r && typeof r === 'object' ? r : {}; } catch { return {}; } };

async function main() {
  if (stappen[0][0] === 'save') {
    const n = stappen[0][1], st = stappen.slice(1); if (!/^[\w-]{1,40}$/.test(n || '') || !st.length) throw new Error('use: save <name> + step + step');
    if (st.some(s => !['open', 'frame', 'map', 'block', 'see', 'text', 'click', 'fill', 'wait', 'read', 'where', 'errors', 'tools', 'call', 'stop'].includes(s[0]))) throw new Error('a recipe may not hold that step');
    const r = recepten(); r[n] = st; fs.mkdirSync(THUIS, { recursive: true }); fs.writeFileSync(RECF, JSON.stringify(r)); console.log('saved ' + n + ' (' + st.length + ' steps)'); return;
  }
  if (stappen[0][0] === 'recipes') { console.log(Object.entries(recepten()).map(([n, s]) => n + ': ' + s.map(x => x.join(' ')).join(' + ')).join('\n') || '(none)'); return; }
  if (stappen[0][0] === 'forget') { const r = recepten(); delete r[stappen[0][1]]; fs.writeFileSync(RECF, JSON.stringify(r)); console.log('ok'); return; }
  if (stappen[0][0] === 'run') {
    const r = recepten(), [, n, ...a] = stappen[0]; if (!Object.hasOwn(r, n)) throw new Error('no such recipe; have: ' + (Object.keys(r).join(', ') || 'none'));
    stappen.splice(0, 1, ...r[n].map(s => s.map(x => x.replace(/\{(\d)\}/g, (_, i) => { if (a[i - 1] === undefined) throw new Error('recipe needs value ' + i); return a[i - 1]; }))));
  }
  if (stappen.every(s => s[0] === 'read')) { // geen browser nodig
    const uit = []; let t0 = Date.now();
    for (const s of stappen) { const r = await lezen(s[1], s.slice(2).join(' ')); uit.push(r.t); let h; try { h = new URL(s[1]).host; } catch { } logZet({ step: 'read', site: h, ms: Date.now() - t0, ok: true }); }
    const tekst = uit.join('\n'); tellen(stappen, argv, tekst, !/^ERROR|^\(not found/.test(tekst), false);
    console.log(tekst); return;
  }
  if (!stappen[0].length) { console.log('[--hidden] open <address> | frame <site> [word] | frame back | map [word|links] | block <nr,nr> | see [word|all|menu] | text [word] | read <address> [word] | tools | call <tool> <json> | click <nr or name> | fill <nr or name> <value> | save <name> + steps | run <name> [values] | recipes | forget <name> | upload <nr> <file> | wait <text> | photo | where | errors | log [errors|nr] | doctor | counter [reset] | stop   (separate steps with +)'); return; }
  if (stappen[0][0] === 'log') {
    const a = stappen[0][1], l = logLees(), k = a === 'errors' ? l.filter(x => x.ok === false).slice(-15) : l.slice(-(+a || 15));
    console.log(k.map(x => `${x.t.slice(5, 19)} ${x.run} ${x.step} ${x.site || ''} ${x.ms}ms ${x.ok ? 'ok' : 'ERROR ' + x.error}`).join('\n') || '(log is empty)'); return;
  }
  if (stappen[0][0] === 'doctor') {
    const r = [], z = (n, ok, m) => r.push((ok ? 'ok   ' : 'FAIL ') + n + ': ' + m);
    z('node', +process.versions.node.split('.')[0] >= 22, process.versions.node + ' (22 or newer)'); z('browser', !!EDGE, EDGE ? path.basename(EDGE) : 'no Edge or Chrome found');
    let s = 'ok'; try { fs.mkdirSync(THUIS, { recursive: true }); fs.writeFileSync(path.join(THUIS, 't'), '1'); fs.rmSync(path.join(THUIS, 't')); } catch (e) { s = e.code; } z('folder', s === 'ok', THUIS + ' ' + s);
    z('settings', true, fs.existsSync(path.join(THUIS, 'settings.json')) ? `user settings: ${(INST.allow || []).length} allowed, ${(INST.block || []).length} blocked, uploads ${INST.uploadDir ? 'on' : 'off'}` : 'none (user and tool decide)');
    const p = await poort(false); z('running', true, p ? 'browser is open' : 'browser is not open');
    const f = logLees().slice(-200).filter(x => x.ok === false), g = {}; f.forEach(x => { const k = x.step + ': ' + x.error; g[k] = (g[k] || 0) + 1; });
    r.push('errors in last 200 steps: ' + f.length, ...Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `  ${n}x ${k}`)); console.log(r.join('\n')); return;
  }
  if (stappen[0][0] === 'counter') { if (stappen[0][1] === 'reset') fs.rmSync(TEL, { force: true }); console.log(telRegel(telLees())); return; }
  // Vast tabblad onthouden: geen zoekwerk per opdracht en een ander tabblad wordt niet per ongeluk bediend.
  const bij = path.join(MAP, 'tab.txt');
  let v = null; try { v = await verbind(fs.readFileSync(bij, 'utf8').split('\n')[1]); } catch { }
  if (!v) {
    const p = await poort(stappen[0][0] === 'open');
    if (!p) throw new Error('the browser is not open; start with open <address>');
    const tabs = (await (await fetch(`http://127.0.0.1:${p}/json`)).json()).filter(t => t.type === 'page' && !t.url.startsWith('devtools:'));
    let id = ''; try { id = fs.readFileSync(bij, 'utf8').split('\n')[0]; } catch { }
    const tab = tabs.find(t => t.id === id) || tabs[0]; if (!tab) throw new Error('no tab');
    fs.writeFileSync(bij, tab.id + '\n' + tab.webSocketDebuggerUrl);
    v = await verbind(tab.webSocketDebuggerUrl);
  }
  const { c, dialogen, st, sluit } = v;
  await c('Page.enable');
  const frame = async () => (await c('Page.getFrameTree')).frameTree.frame;
  const nietHier = u => { let o; try { o = new URL(u).origin; } catch { o = 'null'; } return o === 'null' ? 'no web page open' : waarom(u) || 'the page moved to another site: ' + o + '. Not read. Use open ' + o + ' if the task needs it, so the user or tool can decide'; };
  const doe = async (opdracht, arg, object) => {
    const f = await frame();
    if (!mag(f.url)) throw new Error(nietHier(f.url));
    const { executionContextId } = await c('Page.createIsolatedWorld', { frameId: f.id, worldName: 'nb' });
    const r = await c('Runtime.callFunctionOn', { functionDeclaration: inPagina.toString(), executionContextId, arguments: [{ value: opdracht }, { value: arg ?? null }], returnByValue: !object });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || 'error in page');
    if (r.result.value?.fout) throw new Error(r.result.value.fout);
    return object ? r.result : r.result.value;
  };
  const geladen = async tot => { for (let i = 0; i < 300 && st.laadt && Date.now() < tot; i++) await slaap(50); };
  const stil = async (rust = 120, max = 3000) => {               // wacht tot de pagina klaar is en even niet verandert
    const js = `new Promise(ok => { let t; const klaar = () => { o.disconnect(); clearTimeout(t); clearTimeout(e); ok(document.readyState); }, o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(klaar, ${rust}); }), e = setTimeout(klaar, ${max}); o.observe(document, { subtree: true, childList: true, attributes: true }); t = setTimeout(klaar, ${rust}); })`;
    const tot = Date.now() + (st.traag ? 2000 : 12000);                               // een frame dat nooit klaar is mag de pagina niet ophouden
    for (let i = 0; i < 40; i++) {
      await geladen(tot); if (Date.now() > tot) { st.traag = true; return; }
      const r = await Promise.race([c('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }).catch(() => null), slaap(max + 3000)]);
      if (r?.result?.value === 'complete' && !st.laadt) return; await slaap(100);
    }
  };
  const klaar = async () => { await slaap(60); await stil(); };
  // Eindigt de reeks met klikken of invullen, dan komt vanzelf terug wat er veranderde: scheelt een aanroep.
  const auto = ['click', 'fill'].includes(stappen.at(-1)[0]); let gezet = false;
  /* Tools the page itself offers to agents: WebMCP where the browser has it, otherwise window.aiTools. Runs in the page; what comes back is data. */
  const gereedschap = async (naamT, invoer) => {
    const hier = (await frame()).url; if (!mag(hier)) throw new Error(nietHier(hier));
    let inv = null; if (naamT) { try { inv = JSON.parse(invoer); } catch { inv = { text: invoer }; } }
    const js = `(async (n, inv) => { const l = Array.isArray(window.aiTools) ? window.aiTools : []; const T = navigator.modelContextTesting;
      const lijst = l.length ? l.map(t => [t.name, t.description, t.inputSchema]) : T && T.listTools ? (await T.listTools()).map(t => [t.name, t.description, typeof t.inputSchema === 'string' ? JSON.parse(t.inputSchema) : t.inputSchema]) : [];
      if (!n) return lijst.length ? lijst.slice(0, 30).map(t => t[0] + '(' + Object.entries((t[2] && t[2].properties) || {}).map(p => p[0] + (p[1].enum ? ':' + p[1].enum.join('|') : '')).join(', ') + ') ' + String(t[1] || '').slice(0, 120)).join('\\n') : '(this page offers no tools)';
      const t = l.find(x => x.name === n); const r = t ? await t.execute(inv) : T && T.executeTool ? await T.executeTool(n, JSON.stringify(inv)) : (() => { throw new Error('no such tool'); })();
      const c = r && r.content ? r.content.map(x => x.text || '').join(' ') : typeof r === 'string' ? r : JSON.stringify(r); return String(c).slice(0, 2500); })(${JSON.stringify(naamT)}, ${JSON.stringify(inv)})`;
    const r = await c('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(naamT ? 'tool failed' : 'tools could not be read'); return String(r.result.value);
  };
  const ga = async (adres, referrer) => {
    const nee = waarom(adres); if (nee) throw new Error(nee);
    fs.writeFileSync(GEOPEND, JSON.stringify([...new Set([...geopend(), site(adres)])]));
    const n = await c('Page.navigate', { url: adres, ...(referrer && { referrer }) }); if (n.errorText) throw new Error(n.errorText); await stil();
    // Uitgestelde onderdelen laden pas na een muisbeweging.
    for (const x of [5, 9]) await c('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: x }); await slaap(150); await stil(350, 5000);
    const hier = (await frame()).url; uit.push(mag(hier) ? 'open ' + hier.split(referrer === undefined ? '?' : /[?#]/)[0] : nietHier(hier));
    return mag(hier);
  };
  /* A frame of another site, opened on its own by the NAME of that site (never by number: the page could swap the frame in between). Same rules as open. */
  const kader = async (naamF, woord) => {
    if (naamF === 'back') {
      const h = await c('Page.getNavigationHistory'), e = h.entries[h.currentIndex - 1]; if (!e) throw new Error('nothing to go back to');
      if (!mag(e.url)) throw new Error(nietHier(e.url));
      await c('Page.navigateToHistoryEntry', { entryId: e.id }); await klaar(); const hier = (await frame()).url; uit.push(mag(hier) ? 'open ' + hier.split(/[?#]/)[0] : nietHier(hier)); return;
    }
    let wens = ''; try { wens = site(/^https?:\/\//i.test(naamF) ? naamF : 'http://' + naamF); } catch { }
    if (!naamF || !wens) throw new Error('use: frame <site> [word], or frame back');
    let l = [], k = []; const z = (woord || '').toLowerCase();
    for (let i = 0; i < 12; i++) {                                 // een frame komt soms pas later
      l = (await doe('frames')).filter(f => { try { f.s = site(f.u); return true; } catch { return false; } });
      k = l.filter(f => f.s === wens); if (k.length) break; await slaap(250);
    }
    const pad = f => { const u = new URL(f.u); return u.host + u.pathname.slice(0, 60) + (f.t ? ' "' + f.t + '"' : ''); };
    if (!k.length) throw new Error('no frame of that site: ' + wens + '. Frames here: ' + ([...new Set(l.map(f => new URL(f.u).host))].slice(0, 8).join(', ') || 'none'));
    if (z) { k = k.filter(f => pad(f).toLowerCase().includes(z)); if (!k.length) throw new Error('no frame with that word: ' + woord); }
    if (k.some(f => f.zicht)) k = k.filter(f => f.zicht);
    if (new Set(k.map(f => f.u)).size > 1) throw new Error(k.length + ' frames of that site: ' + k.slice(0, 6).map(pad).join(', ') + '. Add a word: frame <site> <word>');
    const thuis = new URL((await frame()).url), doel = k[0].u;
    if (!await ga(doel, k[0].ref && !(thuis.protocol === 'https:' && doel.startsWith('http:')) ? thuis.origin + '/' : '')) return;
    const code = (await c('Runtime.evaluate', { expression: "(performance.getEntriesByType('navigation')[0]||{}).responseStatus||0", returnByValue: true })).result.value;
    if (code >= 400) uit.push('status ' + code + ': this frame refuses to load outside its page. Use frame back');
    else if (await doe('leeg')) uit.push('this frame shows nothing on its own; it may only work inside its page. Use frame back');
  };
  const uit = []; let nu = '', t0 = Date.now(), gedaan = 0;
  const STAP = ['map', 'block', 'read', 'tools', 'call', 'open', 'frame', 'see', 'text', 'click', 'fill', 'upload', 'wait', 'photo', 'js', 'watch', 'where', 'errors', 'stop'];
  const noteer = async (ok, error) => { let sn; if (nu !== 'stop') try { const u = new URL((await frame()).url); sn = u.protocol.startsWith('http') ? u.host : undefined; } catch { } logZet({ step: STAP.includes(nu) ? nu : '(unknown)', site: sn, ms: Date.now() - t0, ok, error }); };
  try {
    for (const [s, a, ...rest] of stappen) { const b = s === 'fill' && rest.length ? rest.join(' ') : rest[0]; // zonder aanhalingstekens niet stil afkappen
      if (nu) await noteer(true);
      nu = s || ''; t0 = Date.now(); gedaan++;
      if (s === 'open') await ga(a);
      else if (s === 'frame') await kader(a, rest.join(' ')); else if (s === 'read') { const r = await lezen(a, rest.join(' ')); uit.push(r.t);  }
      else if (s === 'tools') uit.push(await gereedschap('', null));
      else if (s === 'call') { uit.push(await gereedschap(a, rest.join(' ') || '{}')); await klaar(); }
      else if (['see', 'text', 'map', 'block'].includes(s)) { const r = await doe(s, s === 'block' ? String(a || '1').replace(/[^\d,]/g, '') : s === 'map' ? [a, ...rest].filter(Boolean).join(' ') : a); if (s === 'map' && !a) { const g = await gereedschap('', null).catch(() => ''); if (g && g[0] !== '(') r.t += '\npage tools: ' + g.split('\n').map(x => x.split(')')[0] + ')').join(' · ') + ' (use: call <tool> <json>)'; } uit.push(r.t);  }
      else if (s === 'click') {
        if (auto && !gezet) { await doe('see', ' basis'); gezet = true; }
        const { x, y } = await doe('plek', { nr: a });
        await c('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
        await klaar();
      } else if (s === 'fill') { if (auto && !gezet) { await doe('see', ' basis'); gezet = true; } await doe('vul', { nr: a, waarde: b ?? '' }); }
      else if (s === 'upload') {
        if (!INST.uploadDir) throw new Error('uploads are off; the user can set uploadDir in settings.json');
        const f = fs.realpathSync.native(path.resolve(b)), basis = fs.realpathSync.native(INST.uploadDir) + path.sep;
        if (!f.startsWith(basis)) throw new Error('only files from ' + INST.uploadDir);
        const o = await doe('element', { nr: a }, true);
        await c('DOM.setFileInputFiles', { files: [f], objectId: o.objectId });
      } else if (s === 'wait') {
        let ok = false; for (let i = 0; i < 80 && !ok; i++) { ok = await doe('heeft', a).catch(() => false); if (!ok) await slaap(250); }
        if (!ok) throw new Error('did not appear: ' + a);
      } else if (s === 'photo') {
        const hier = (await frame()).url; if (!mag(hier)) throw new Error(nietHier(hier));
        const f = path.join(MAP, 'photo.jpg'); fs.writeFileSync(f, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data, 'base64')); uit.push(f);
      } else if (s === 'errors') {                                // console errors and failed requests of this page
        const hier = (await frame()).url; if (!mag(hier)) throw new Error(nietHier(hier));
        const l = []; v.op(m => {
          if (m.method === 'Log.entryAdded' && /error|warning/.test(m.params.entry.level)) { const e = m.params.entry; if (/[/]favicon[.]ico$/.test((e.url || '').split('?')[0])) return; /* the browser asks for it by itself; a page without one is not broken */ l.push(e.level + ' ' + e.text + (e.url ? ' ' + e.url.split('?')[0] : '')); }
          else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; l.push('exception ' + (d.exception?.description || d.text).split('\n').slice(0, 2).join(' ')); }
          else if (m.method === 'Runtime.consoleAPICalled' && /error|assert/.test(m.params.type)) l.push('console ' + m.params.args.map(x => x.value ?? x.description ?? '').join(' '));
        });
        await c('Log.enable'); await c('Runtime.enable'); await slaap(400); await c('Runtime.disable'); await c('Log.disable'); v.op(null);
        uit.push(l.length ? l.length + ' errors\n' + l.slice(-10).map(x => x.replace(/\s+/g, ' ').slice(0, 220)).join('\n') : 'no errors');
      } else if (s === 'js' || s === 'watch') {                  // a value of the page's own script, once or followed for some seconds
        const hier = (await frame()).url; if (!mag(hier)) throw new Error(nietHier(hier));
        let eigen = false; try { const u = new URL(hier); eigen = u.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) || /\.(localhost|test)$/.test(u.hostname); } catch { }
        if (!eigen) throw new Error(s + ' only works on a page of your own (localhost, 127.0.0.1 or a file)');
        const sec = s === 'watch' ? Math.min(120, Math.max(1, +a || 0)) : 0, expr = (s === 'watch' ? rest : [a, ...rest]).filter(x => x != null).join(' ');
        if (!expr || (s === 'watch' && !(+a > 0))) throw new Error(s === 'watch' ? 'use: watch <seconds> <expression>' : 'use: js <expression>');
        const lees = async () => { const r = await c('Runtime.evaluate', { expression: `(() => { try { const v = (${expr}); return JSON.stringify(v === undefined ? null : v) ?? 'null' } catch (e) { return 'ERR ' + e.message } })()`, returnByValue: true }); if (r.exceptionDetails) { const fout = (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]; if (!/^SyntaxError/.test(fout)) return 'ERR ' + fout; /* several statements: run as written, the last value counts */ const r2 = await c('Runtime.evaluate', { expression: expr, returnByValue: true }); if (r2.exceptionDetails) return 'ERR ' + (r2.exceptionDetails.exception?.description || r2.exceptionDetails.text).split('\n')[0]; return JSON.stringify(r2.result?.value === undefined ? null : r2.result.value) ?? 'null'; } return String(r.result?.value); };
        if (s === 'js') { let w = await lees(); if (/^ERR /.test(w)) w += ' (page: ' + hier.split(/[?#]/)[0] + '; check that this is your page and that it has loaded)'; uit.push(w.length > 1500 ? w.slice(0, 1500) + ' … (' + w.length + ' chars; ask for a smaller part)' : w); }
        else {
          // Elke 100 ms een meting; per getal alleen begin, eind, kleinste en grootste, zodat een minuut kijken een paar regels kost.
          const pad = {}, plat = (w, p, i) => { if (typeof w === 'number' || typeof w === 'boolean' || typeof w === 'string' || w === null) { (pad[p] ??= []).push([i, w]); } else if (Array.isArray(w)) { (pad[p + '.length'] ??= []).push([i, w.length]); w.slice(0, 40).forEach((x, k) => plat(x, p + '[' + k + ']', i)); } else if (w && typeof w === 'object') for (const k of Object.keys(w).slice(0, 40)) plat(w[k], p ? p + '.' + k : k, i); };
          let n = 0, fout = 0, eerste = ''; const begin = Date.now();
          while (Date.now() - begin < sec * 1000) { const w = await lees(); if (w.startsWith('ERR ')) { fout++; eerste ||= w; } else { try { plat(JSON.parse(w), '', n); } catch { fout++; eerste ||= 'ERR not JSON'; } } n++; await slaap(100); }
          const g = x => Number.isInteger(x) ? String(x) : Math.abs(x) >= 100 ? x.toFixed(1) : x.toPrecision(4).replace(/\.?0+$/, '');
          const regels = Object.entries(pad).map(([p, m]) => { const w = m.map(x => x[1]), getal = w.every(x => typeof x === 'number'), kort = m.length < n - fout ? ` (in ${m.length} of ${n - fout})` : '';
            if (!getal) { const u = [...new Set(w.map(x => JSON.stringify(x)))]; return `${p || 'value'}: ${u.length === 1 ? 'always ' + u[0].slice(0, 60) : u.length + ' values, ' + u.slice(0, 4).map(x => x.slice(0, 30)).join(' ')}${kort}`; }
            if (w.some(x => !Number.isFinite(x))) return `${p || 'value'}: NOT FINITE${kort}`;
            const mn = Math.min(...w), mx = Math.max(...w); let keer = 0, t = 0, sprong = 0; for (let i = 1; i < w.length; i++) { const d = w[i] - w[i - 1], sg = Math.sign(d); if (sg && t && sg !== t) keer++; if (sg) t = sg; sprong = Math.max(sprong, Math.abs(d)); }
            return mn === mx ? `${p || 'value'}: constant ${g(mn)}${kort}` : `${p || 'value'}: ${g(w[0])} -> ${g(w[w.length - 1])}, min ${g(mn)}, max ${g(mx)}, turns ${keer}, biggest step ${g(sprong)}${kort}`; });
          uit.push(`watched ${((Date.now() - begin) / 1000).toFixed(1)} s, ${n} samples, ${fout} failed${eerste ? ' (' + eerste.slice(0, 120) + ')' : ''}\n` + regels.slice(0, 80).join('\n') + (regels.length > 80 ? `\n… ${regels.length - 80} more values; watch a smaller expression` : ''));
        }
      } else if (s === 'where') { const hier = (await frame()).url; uit.push(mag(hier) ? hier.split('?')[0] : nietHier(hier)); }
      else if (s === 'stop') { fs.rmSync(bij, { force: true }); fs.rmSync(GEOPEND, { force: true }); await c('Browser.close').catch(() => {}); uit.push('closed'); }
      else throw new Error('unknown step ' + s);
    }
    if (nu) await noteer(true);
    if (auto && gezet) { await klaar(); const hier = (await frame()).url; if (mag(hier)) { const r = await doe('see', ' diff'); uit.push(r.t);  } else uit.push(nietHier(hier)); }
  } catch (e) { uit.push('ERROR: ' + e.message + ' [' + RUN + ']'); if (stappen.length > 1) uit.push('step ' + gedaan + ' (' + nu + ') failed' + (stappen.length > gedaan ? '; not run: ' + stappen.slice(gedaan).map(x => x[0]).join(', ') : '')); process.exitCode = 1; await noteer(false, foutKort(e.message)); }
  if (dialogen.length) uit.push('dialog ' + dialogen.join(' | '));
  const tekst = uit.join('\n') || 'ok'; tellen(stappen, argv, tekst, !process.exitCode, auto);
  console.log(tekst);
  sluit(); setTimeout(() => process.exit(process.exitCode || 0), 30);
}
main().catch(e => { console.log('ERROR: ' + e.message + ' [' + RUN + ']'); logZet({ step: 'start', ms: Math.round(process.uptime() * 1000), ok: false, error: foutKort(e.message) }); process.exitCode = 1; });
