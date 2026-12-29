// The programs the plugin starts: Node.js (with kaart-hook.mjs) and the Python that has Pillow.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { map, meldVeilig } from './map'
import { laatsteRegel } from './meld'
import { t as tr } from './taal'

// Node.js: every server call of the plugin runs hooks/tegoed.mjs through node. Without node there is no account and no welcome credit.
// Checked at each session start; reported once per computer to /tel (LeanMap/node-gemeld marks it done).
const nodeAtoom = atom({ plugin: 'tokensaver-ai', key: 'node' } as const, false)
// The engine reads an atom only in the file that names it: other files read it through this.
export async function isNodeWeg($: EngineInterface): Promise<boolean> {
  return read($, nodeAtoom)
}
export async function kijkNode($: EngineInterface) {
  kaartHookTot = 0
  kaartHookMislukt = 0
  kaartHookRuns = 0
  let ok = false
  try {
    const r = await $.process.run(['node', '--version'], { timeoutMs: 10_000 })
    ok = r.exitCode === 0 && Number(/^v(\d+)/.exec(String(r.stdout ?? '').trim())?.[1] ?? 0) >= 18 // tegoed.mjs needs fetch: node 18 or newer
    nodeStaat.nodeVersie = r.exitCode === 0 ? String(r.stdout ?? '').trim().slice(0, 20) : ''
  } catch {
    ok = false
  }
  const weg = !ok
  await update($, nodeAtoom, () => weg) // the pane reads this atom when it is drawn
  const merk = `${await map($)}/LeanMap/node-gemeld`
  const gemeld = await $.fs.read(merk).then(() => true, () => false)
  if (!gemeld) {
    const verstuurd = await $.http
      .fetch('https://api.tokensaver.ai/tel', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ p: weg ? '/plugin/geen-node' : '/plugin/node', r: '', c: '', g: '' }) })
      .then(r => r?.ok === true, () => false)
    if (verstuurd) await $.fs.write(merk, '1').catch(() => undefined)
  }
  if (weg) $.ui.toast(tr('tokensaver.ai: voor je tegoed heeft tokensaver.ai Node.js nodig. Installeer het via https://nodejs.org en start Claude Code opnieuw.', 'tokensaver.ai: tokensaver.ai needs Node.js for your credit. Install it from https://nodejs.org and restart Claude Code.'))
}
// kaart-hook.mjs (the map, the reading rules) runs as a hooks module: it needs node, so without node nothing runs and nothing is said.
// Any problem (no run, a failing run, a timeout, bad JSON) gives null: the event goes on as it was.
// 15 s and not 5: the run itself takes well under a second, but a cold node start on a slow or scanned Windows pc, plus the map's own
// node run inside it (3 s at most), went past 5 s at customers (18-12: 5 times on 2 installations, 0.61.28).
// After a run that threw (a timeout, or node that cannot start; a failing exit code does not throw) the hook rests for five minutes, and
// after three in a row it is skipped until the next session start (kijkNode): where node itself hangs, a customer waits a few times and not
// at every read; where the computer was only busy for a moment, the map comes back within the same chat (28 Dec 2026: 17 times on 2
// installations, each time gone for the rest of the chat). The report carries how long the run took (whole seconds), the node version the
// start check found and whether it was the first run since that check, so the next report shows where it hangs.
const KAART_RUST_MS = 5 * 60_000
const KAART_MISLUKT_MAX = 3
// A run the engine cut short because the person interrupted the turn is no failure of node: no report and no rest. A timeout says "still
// running after"; an abort that took longer than this can be a busy computer and still counts (29 Dec 2026: 2 reports of 1 s on 0.61.39).
const KAART_ONDERBROKEN_MS = 5_000
export const isOnderbroken = (tekst: string, ms: number) => /\baborted\s*$/.test(tekst) && ms < KAART_ONDERBROKEN_MS
let kaartHookTot = 0 // no run before this time
let kaartHookMislukt = 0
let kaartHookRuns = 0

// Shared with other files: read and set as nodeStaat.<name>.
export const nodeStaat = {
  nodeVersie: '',
  // The beeld script runs under the first Python that has Pillow: python, python3 (Mac, Linux) or py -3 (Windows). Looked for once
  // (the promise is kept) and again at each session start; null when none works, then the tool is not offered and the keten refusal
  // says what is missing.
  pythonVinden: null as Promise<string[] | null> | null,
}

export async function kaartHook($: EngineInterface, invoer: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  if (kaartHookMislukt >= KAART_MISLUKT_MAX) return null
  const begin = await $.clock.now().catch(() => 0)
  if (begin < kaartHookTot) return null
  const eerste = kaartHookRuns++ === 0
  try {
    if (await read($, nodeAtoom)) return null
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/kaart-hook.mjs`], { stdin: JSON.stringify(invoer), timeoutMs: 15_000 })
    kaartHookMislukt = 0
    if (r.exitCode !== 0) {
      meldVeilig($, 'fout', 'kaart-hook', `exit ${r.exitCode}`, `${laatsteRegel(r.stderr ?? '')} | node ${nodeStaat.nodeVersie || 'onbekend'}`)
      return null
    }
    const uit = JSON.parse(String(r.stdout ?? '').trim() || 'null')
    const h = uit?.hookSpecificOutput
    return h && typeof h === 'object' ? (h as Record<string, unknown>) : null
  } catch (x) {
    const tekst = String((x as Error)?.message ?? '')
    const nu = await $.clock.now().catch(() => begin)
    if (isOnderbroken(tekst, nu - begin)) return null
    kaartHookMislukt++
    kaartHookTot = nu + KAART_RUST_MS
    const sec = Math.round((nu - begin) / 1000)
    meldVeilig($, 'fout', 'kaart-hook', String((x as Error)?.name || 'stil'), `${tekst.slice(0, 120)} | ${sec}s | node ${nodeStaat.nodeVersie || 'onbekend'} | ${eerste ? 'eerste' : 'later'}`)
    return null
  }
}
export function pythonMetPIL($: EngineInterface) {
  nodeStaat.pythonVinden ??= (async () => {
    for (const kandidaat of [['python'], ['python3'], ['py', '-3']]) {
      const r = await $.process.run([...kandidaat, '-c', 'import PIL'], { timeoutMs: 10_000 }).catch(() => null)
      if (r?.exitCode === 0) return kandidaat
    }
    return null
  })()
  return nodeStaat.pythonVinden
}
