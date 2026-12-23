import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, SessionContextBreakdown } from 'claude-code'

import type { Paneel, Stand } from '../types'
// The ticket per account (tegoed.mjs kaartje), added to the buy address as k; empty when none could be had (then no k, never an error).
let koopTicket = ''
let paneelVerversen: { cancel: () => void } | null = null
import { DUW, DUW_EN, leesUren, leestAlleen, onschuldig, PAUZE } from './doorwerk'
import { codeVan, vensterVan, wensVan } from './opdracht'
import { SAMEN_ZIN, samen, type Spoor } from './samen'
import { alleenHoofd, DENK_STAART, goedkoop, kortGebruikt, koud, kortNamen, kortPowerShell, kortSkills, langeNamen, schoonNaam, splitsMcp, wachtTijd } from './begin'
import { PRIJSDATUM, dollar, erbij, isGeld, kapOpen, kostErbij, isUur, kosten, leegGeld, modelWinst, samengevat, stap, trap, vensterErbij, volNaam } from './geld'
import type { Geld, Verbruik } from './geld'
import { aannameTekst, beeld, bronTekst, isBoek, leegBoek, leesAdvies, naamDenk, naamModel, prijsRegels, telOp, voegSamen, vraag } from './instel'
import type { Boek, Bron } from './instel'
import { GESCHAT, GESCHAT_FABLE, GESCHAT_MODEL, GESCHAT_ZELF, MIN_PUNTEN, START_TEKENS, type Tijdvak, boekLimieten, leesLimieten, limietNaam, ONDERDELEN, TELLERS, aboWaarde, boekSpaar, deelSamengevat, deelStap, denkGeschat, ijk, herstelAbo, isAbo, isDeel, schoonSpaar, leegAbo, leegDeel, leegLijst, leegSpaar, lijstStap, lijstTekens, perWeek, rondeKost, spaarBeeld, spaarVanaf, standaardPrijs, voegSpaar } from './spaar'
import type { Abo, Deel, Herkomst, Lijst, SpaarBoek } from './spaar'
import { BELEID, BETALEN_AAN, FUNCTIES, geldend, licentieTekst, moetBetalen, openNu, planVoor } from './licentie'
import { AF_WACHT, aandeelTekst, afrekening, bijladenTekst, echtTegoed, isWelkom, leesBijladenUit, leesBijlaadUit, leesCodeUit, leesEchtUit, leesStandUit, leesTegoed, leesUitbetaalUit, leesWelkomUit, moetAfsturen, moetBijladen, naarV2, oudOver, pasStandToe, saldo, schrijfAf, voegCode } from './tegoed'
import type { StandFout, StandUit, Tegoed } from './tegoed'
import { KOOP, VERSIE } from './adres'
import { BIJWERK, leesNieuwste, leesStand, versieTekst } from './versie'
import { staatAan, zetAan } from './bijwerk'
import { STAFFEL } from './staffel'
import { aboMelding, planNaam, planPrijs, type Login } from './spaar'
import type { Echt } from './tegoed'
import { type DagPost, drempelTekst, hulpDeel, leesPerVerzoek, moetPerVerzoek, perVerzoekDelen, perVerzoekTekst, perVerzoekVerschil, verschilWaar, vensterTerugUsd } from './perverzoek'
import type { Functie } from './licentie'
import { duur, forkKost, gered, gezien, leesKost, leesMax, magWarm, TTL_MS, waaromNiet, wachtMs, WARM_MEEST } from './warm'
import type { Laatste, WarmNiet } from './warm'
import { krapHulp, krapSkills, krapUitslagen, leesNaSamen } from './nasamen'
import type { Rij } from './nasamen'
import { bronChat, gesprekBlokken, heeftVerwijzing, kortInstructie, leesKortSamen, metVerwijzing, voegErbij, ZOEK_NAAM, ZOEK_SCHEMA, ZOEK_TEKST, ZOEK_TOOL, zoekTekst as zoekGesprek } from './terugzoek'
import type { Bericht } from './terugzoek'
import { haalLessen, lesInstructie, leesLessen, leesLessenStand, pastLessen, schoonBron, schrijfLessen, toonLessen, verwerkLessen } from './lessen'
import type { Les } from './lessen'
import { leesPauzeSamen, uitslagPauze, waaromPauze, winstNu, winstWaarde } from './pauze'
import type { Wacht } from './pauze'
import { isAan, zetCache5 } from './cache5'
import { isLezen, isLui, kort, slaOver } from './kort'
import { type Gezien, HERHAAL_ZIN, isHerhaling } from './herhaal'
import { UITZETBAAR, boekSchade, isSchade, leegSchade, leegVanzelf, leesVanzelf, moetUit, schadeBeeld, terugTekst, toonMelding, uitTekst, voegSchade, weekGeld, zetUit, zetWeerAan, zetWeg } from './schade'
import type { SchadeBoek, Vanzelf } from './schade'
import { leesTerugkijk, terugKop, terugRegels, terugVoorbehoud } from './rapport'
import { modelZin, moetWeek, warmZin, weekZin } from './moment'
import { inStukken, isWachten } from './wacht'
import { kiesTaal, leesKeuze, ONDERDEEL_EN, TAAL_BESTAND, t as tr, taal, zetTaal } from './taal'
import { isTellend, leesMerk, merkTekst, metSchaduw, motorGrens, schaduwVan, vensterCompact, vensterStap } from './venster'
import type { Merk } from './venster'
import { beurtRegel, deelErbij, draadNaam, instelWaarde, INSTELLINGEN, invoerMaat, isOud, laatsteDeel, LOG_DEEL, LOG_MAX_REGELS, logNaam, promptRegel, r6, schoon, soort as logSoort, tokensVan, toolRegel, verzoekRegel, woord } from './logboek'
import type { Deel as LogDeel } from './logboek'
import type { Taal } from './taal'
import { BEELD_NAAM, BEELD_SCHEMA, BEELD_TEKST, BEELD_TOOL, DWING_KOP, EERST_LEZEN, GEHEUGEN, UITVOER_KOP, magUitvoerBeeld, exacteLijst, cijferLijst, bekendeTaal, beeldKop, beeldEnv, loontBeeld, magDwingen, beeldStand, beeldKeuze, beeldVoorModel, leesBeeldUit, padMerk, padSleutel, kiesVenster, indexUit } from './beeld'
import { berekenMet, instellingen, leesEigen, programma, regelsIngebouwd, waarde, waardeFout, wisEigen, zetEigen, zetLagen, type Waarde } from './tabel'
import { GEEN_NIVEAU, heeftZin, isNiveau, metZin, welkNiveau, zinGekozen } from './toernooi'
import { KETEN_NAAM, KETEN_SCHEMA, KETEN_TEKST, KETEN_TOOL, UITSLAG_NAAM, UITSLAG_SCHEMA, UITSLAG_TEKST, UITSLAG_TOOL, UITSLAGEN, ketenDrempel, ketenZin, ketenTekst, ketenTelling, leesOplossingen, ontdubbel, letterlijk, metKetenZin, stand as ketenStand } from './keten'
import { isOudePlak, plakTekst, verslagTekst, webTekst, zoekTekst } from './plak'
import { meld, stuur, type Kop } from './meld'
import { perVerzoek } from './perverzoek-meting'
import { bestanden, regels, terugkijk } from './terugkijk'
import { AANTAL, ANDER_AANTAL, appAccount, appChatIds, appMappen, bronRegel, chatMappen, isAnderAccount, naamUit, samenRegel, samenVoor, sessieNaam, datum as chatDatum, id8, nieuwsteChats, neemTekst, samenTekst, titelUit, uitlegRegels } from './deel'
import type { Samenvoeging } from './deel'
import type { Deelchat } from './deel'
import type { Zin } from './toernooi'
import { loopStappen, stand as loopStand } from './stappen'

// One switch for all chats: LeanMap/off holds "1" when the saver is off. The kaart hook reads the same file.
const uit = atom({ plugin: 'tokensaver-ai', key: 'uit' } as const, false)
// What this chat's model was last told.
const gezegd = atom({ plugin: 'tokensaver-ai', key: 'gezegd' } as const, false)

const LEEG: Stand = { chatIn: 0, chatUit: 0, chatBeeld: 0, totIn: 0, totUit: 0, totBeeld: 0, chatUsd: 0, totUsd: 0, sinds: '' }
const stand = atom({ plugin: 'tokensaver-ai', key: 'stand' } as const, LEEG, { shape: 'stand-2' })

// Asked for every tool of every chat and subagent: the folder and the on/off switch are remembered, not fetched each time.
// Fifteen subagents started together asked them thousands of times at once; the plugin fell behind and their tool calls were aborted.
// A chat being taken over or merged (the prompt text of neemTekst / samenTekst): the .jsonl paths it names, how many the AI has read,
// and when it is done. Shown above the prompt and in the terminal; cleared 8 s after the turn ends.
let overname: { paden: string[]; gelezen: number; klaar: boolean; titel: string; t: number } | null = null
let overnameGezien = new Set<string>()
let overnameWis: { cancel: () => void } | null = null
const OVERNAME_TEKST = /Continue here with chat|Ga hier verder met chat|Merge the chats|Voeg de chats/
const ovNorm = (s: string) => s.replaceAll('\\\\', '/').replaceAll('\\', '/')
const overnameMeld = ($: EngineInterface) => {
  const o = overname
  if (!o) return
  const n = o.paden.length
  if (o.klaar) $.ui.status(tr(`tokensaver.ai: chat overnemen — klaar: chat overgenomen`, `tokensaver.ai: taking over chat — done: chat taken over`))
  else $.ui.status(tr(`tokensaver.ai: chat overnemen — ${o.gelezen} van ${n} gelezen`, `tokensaver.ai: taking over chat — ${o.gelezen} of ${n} read`))
  $.ui.invalidate('ui.render')
}
/** Sixteen at a time, in order: one after the other took seconds with 200 chats. */
const samenDoen = async <A, B>(l: readonly A[], f: (a: A) => Promise<B>): Promise<B[]> => {
  const uit: B[] = []
  for (let i = 0; i < l.length; i += 16) uit.push(...(await Promise.all(l.slice(i, i + 16).map(f))))

  return uit
}
/** The chat list of the share tab, read from disk into deelLijst. */
const haalDeelLijst = async ($: EngineInterface) => {
  const begonnen = Date.now()
  const alle: Awaited<ReturnType<typeof bestanden>> = []
  // Only projects/<folder>/<chat>.jsonl: the folders under it hold the logs of subagents, ten times as many files, and none of them is in this list.
  for (const m of chatMappen((await $.env.get('CLAUDE_CONFIG_DIR')) ?? '', await huisVan($)))
    await samenDoen((await $.fs.list(m).catch(() => [])).filter(x => x.kind === 'dir' && !x.isLink), async d => {
      for (const x of await $.fs.list(`${m}/${d.name}`).catch(() => [])) if (x.kind === 'file' && x.name.endsWith('.jsonl')) alle.push({ p: `${m}/${d.name}/${x.name}`, mtimeMs: x.mtimeMs, size: x.size })
    })
  // which account each chat is of, from the desktop app's own list: only the chat ids at the start of each file are read
  const huis = await huisVan($)
  const huidig = await $.session.id().catch(() => '')
  const perChat = new Map<string, string>()
  const accs = new Set<string>() // the account folders the app's list has
  const appNamen = (await $.fs.list(`${huis}/AppData/Local/Claude-Data`).catch(() => [])).filter(x => x.kind === 'dir').map(x => x.name)
  for (const root of appMappen(huis, appNamen)) {
    const map = async (d: string) => (await $.fs.list(d).catch(() => [])) as { name: string; kind: string; size?: number }[]
    for (const acc of await map(root)) {
      if (acc.kind !== 'dir') continue
      for (const org of await map(`${root}/${acc.name}`)) {
        if (org.kind !== 'dir') continue
        await samenDoen(await map(`${root}/${acc.name}/${org.name}`), async f => {
          const pad = `${root}/${acc.name}/${org.name}/${f.name}`
          const naam = appAccount(root, pad)
          if (!naam) return
          accs.add(naam)
          const begin: string[] = []
          try {
            for await (const r of regels($, pad, Math.min(f.size ?? DEEL_APP_KOP, DEEL_APP_KOP))) begin.push(r)
          } catch {}
          for (const id of appChatIds(begin.join('\n'))) perChat.set(id, acc.name)
        })
      }
    }
  }
  const chats: Deelchat[] = []
  // the newest chats of the other account are always in the list (up to ANDER_AANTAL), also when this account has the 20 newest of all
  const vanAnder = (k: { p: string }) => isAnderAccount(perChat, sessieNaam(k.p), huidig) === true
  const keus = [...nieuwsteChats(alle.filter(vanAnder), huidig, ANDER_AANTAL), ...nieuwsteChats(alle.filter(k => !vanAnder(k)), huidig, AANTAL)]
  const lees = async (k: (typeof keus)[number]): Promise<Deelchat> => {
    // only the start of the file: a chat log can be tens of megabytes, the first question stands at its top
    const kop: string[] = []
    try {
      for await (const r of regels($, k.p, Math.min(k.size, DEEL_KOP))) kop.push(r)
    } catch {}
    // the name the app shows stands in the tail (written again every turn); without one, the first question
    const staart: string[] = []
    try {
      for await (const r of regels($, k.p, k.size, undefined, Math.max(0, k.size - DEEL_KOP))) staart.push(r)
    } catch {}
    const titel = naamUit(staart.join('\n')) || naamUit(kop.join('\n')) || titelUit(kop.join('\n'))
    return { id8: id8(k.p), datum: chatDatum(k.mtimeMs), titel, mtimeMs: k.mtimeMs, pad: k.p.replaceAll('\\', '/'), isAnder: isAnderAccount(perChat, sessieNaam(k.p), huidig) }
  }
  chats.push(...(await samenDoen(keus, lees)))
  deelLijst = { t: Date.now(), chats, accs: [...accs] }
  await logRegel($, { k: 'deellijst', ms: Date.now() - begonnen, gezien: alle.length, chats: chats.length, accounts: accs.size })
}
let deelBezig: Promise<void> | null = null
/** The list for this draw, never waited for: until 0.61.33 the first press on the tab stood still until every chat was read, so the
 *  button seemed dead. The list there is (or none, with a line that says so) shows at once, and the panel draws again when it is read. */
const zorgDeelLijst = ($: EngineInterface) => {
  if ((!deelLijst || Date.now() - deelLijst.t > DEEL_HOUD_MS) && !deelBezig) {
    const bezig: Promise<void> = haalDeelLijst($)
      .catch(f => {
        // what was read before stays, and the next try is after DEEL_HOUD_MS: a read that keeps failing must not draw the panel over and over
        deelLijst = { t: Date.now(), chats: deelLijst?.chats ?? [], accs: deelLijst?.accs ?? [] }
        meldVeilig($, 'fout', 'deellijst', 'lezen', f instanceof Error ? f.message : String(f))
      })
      .finally(() => {
        if (deelBezig === bezig) deelBezig = null
      })
    deelBezig = bezig
    void bezig.then(() => update($, paneel, q => ({ ...q, tik: q.tik + 1 }))).catch(() => undefined)
  }

  return { ...(deelLijst ?? { t: 0, chats: [] as Deelchat[], accs: [] as string[] }), zoekt: !deelLijst }
}
/** A new chat in the Claude desktop app with the request filled in (not sent), through the app's own link claude://code/new. Only where
 *  the desktop app draws this session; false where it does not, the link is too long for the system, or the opener fails. */
const LINK_MAX = 1800
const opent = async ($: EngineInterface, tekst: string): Promise<boolean> => {
  try {
    const vlakken = await $.session.surfaces()
    if (!vlakken.some(v => String(v) === 'desktop')) return false
    const cwd = await $.session.cwd().catch(() => '')
    const url = `claude://code/new?q=${encodeURIComponent(tekst)}${cwd ? `&folder=${encodeURIComponent(cwd)}` : ''}`
    if (url.length > LINK_MAX) return false
    const sys = (await $.session.machine()).sysname
    const argv = sys === 'Windows_NT' ? ['rundll32', 'url.dll,FileProtocolHandler', url] : sys === 'Darwin' ? ['open', url] : ['xdg-open', url]
    const r = await $.process.run(argv, { timeoutMs: 10_000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}
const overnameZet = async ($: EngineInterface, tekst: string) => {
  const paden = [...new Set([...tekst.matchAll(/[^\s,"]+\.jsonl/g)].map(m => ovNorm(m[0])))]
  if (!OVERNAME_TEKST.test(tekst) || paden.length === 0) return
  overnameWis?.cancel()
  overnameWis = null
  overnameGezien = new Set()
  overname = { paden, gelezen: 0, klaar: false, titel: paden.map(p => p.split('/').pop()!.replace('.jsonl', '').slice(0, 8)).join(', '), t: await $.clock.now() }
  overnameMeld($)
}
let mapNu: string | undefined
let uitNu: boolean | undefined
const pakketVan = (lokaal: string) => `${lokaal}/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Local`
const map = async ($: EngineInterface) => {
  if (mapNu !== undefined) return mapNu
  const lokaal = await $.env.get('LOCALAPPDATA')
  if (lokaal) {
    // The desktop app from the Windows Store gets its own copy of this folder from Windows; a terminal sees the plain one. When the
    // app's copy exists, every surface uses it, so the credit, the settings and the counters are the same in both.
    const pakket = pakketVan(lokaal)
    // the same question the hook and the scripts ask (existsSync): is the folder there. Only a sure answer is remembered: when the
    // question itself failed (busy disk, time-out) the plain folder is used this once and the next call asks again, or this process
    // would keep its own credit file beside the one the hooks use.
    const isEr = await $.fs.stat(`${pakket}/LeanMap`).then(
      s => s.kind === 'dir',
      no => (/ENOENT$/.test(String((no as Error)?.message ?? '')) ? false : null),
    )
    if (isEr === null) return lokaal

    return (mapNu = isEr ? pakket : lokaal)
  }
  const huis = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? ''

  return (mapNu = `${huis}/.local/share`)
}
// Node.js: every server call of the plugin runs hooks/tegoed.mjs through node. Without node there is no account and no welcome credit.
// Checked at each session start; reported once per computer to /tel (LeanMap/node-gemeld marks it done).
const nodeAtoom = atom({ plugin: 'tokensaver-ai', key: 'node' } as const, false)
const kijkNode = async ($: EngineInterface) => {
  kaartHookUit = false
  kaartHookRuns = 0
  let ok = false
  try {
    const r = await $.process.run(['node', '--version'], { timeoutMs: 10_000 })
    ok = r.exitCode === 0 && Number(/^v(\d+)/.exec(String(r.stdout ?? '').trim())?.[1] ?? 0) >= 18 // tegoed.mjs needs fetch: node 18 or newer
    nodeVersie = r.exitCode === 0 ? String(r.stdout ?? '').trim().slice(0, 20) : ''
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
// After one run that threw (a timeout, or node that cannot start; a failing exit code does not throw) the hook is skipped until the
// next session start (kijkNode): where node itself hangs, a customer waits once, not at every read. The report carries how long the run took (whole seconds), the node version the start check found and whether it was
// the first run since that check, so the next report shows where it hangs.
let kaartHookUit = false
let kaartHookRuns = 0
const kaartHook = async ($: EngineInterface, invoer: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
  if (kaartHookUit) return null
  const eerste = kaartHookRuns++ === 0
  const begin = await $.clock.now().catch(() => 0)
  try {
    if (await read($, nodeAtoom)) return null
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/kaart-hook.mjs`], { stdin: JSON.stringify(invoer), timeoutMs: 15_000 })
    if (r.exitCode !== 0) return null
    const uit = JSON.parse(String(r.stdout ?? '').trim() || 'null')
    const h = uit?.hookSpecificOutput
    return h && typeof h === 'object' ? (h as Record<string, unknown>) : null
  } catch (x) {
    const tekst = String((x as Error)?.message ?? '')
    kaartHookUit = true
    const sec = Math.round(((await $.clock.now().catch(() => begin)) - begin) / 1000)
    meldVeilig($, 'fout', 'kaart-hook', String((x as Error)?.name || 'stil'), `${tekst.slice(0, 120)} | ${sec}s | node ${nodeVersie || 'onbekend'} | ${eerste ? 'eerste' : 'later'}`)
    return null
  }
}
const bestand = async ($: EngineInterface) => `${await map($)}/LeanMap/off`
// The folder of meld.ts (meld.json, meld-uit, meld-gemeld). The map is remembered, so this costs no request.
const lmVan = async ($: EngineInterface) => `${await map($)}/LeanMap`
// A report never holds up or breaks the hook it comes from: it is not awaited, and its own failure is dropped.
const meldVeilig = ($: EngineInterface, t: 'fout' | 'actie', plek: string, soort: string, regel?: string) => {
  void lmVan($).then(l => meld($, l, t, plek, soort, regel)).catch(() => undefined)
}
// What a report carries about the computer (kop), no id: the plugin version (read once), Claude Code's version, the surface, the platform,
// node (the version the start check found) and python (the command that found Pillow). The start check fills in node and python.
let pluginVersie: string | undefined
let nodeVersie = ''
let meldSurface = ''
const pluginVersieVan = async ($: EngineInterface) => {
  pluginVersie ??= await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`).then(t => String((JSON.parse(t) as { version?: unknown }).version ?? '').slice(0, 20)).catch(() => '')
  return pluginVersie
}
const meldKop = async ($: EngineInterface): Promise<Kop> => ({
  v: await pluginVersieVan($),
  cc: await $.session.version().then(x => x.version, () => ''),
  s: meldSurface,
  os: await $.session.info().then(i => i.platform ?? '', () => ''),
  node: nodeVersie,
  py: (await pythonVinden)?.join(' ') ?? '',
})
// Sends the counts: at most once an hour, or at once when forced (the end of a session). Never throws.
const meldStuur = async ($: EngineInterface, forceer = false) => stuur($, await lmVan($), await meldKop($), forceer)
// The notice, once per computer (meld-gemeld), in the chosen language, shown as the Node.js notice is.
const meldMelding = async ($: EngineInterface) => {
  const merk = `${await lmVan($)}/meld-gemeld`
  if (await $.fs.read(merk).then(() => true, () => false)) return
  $.ui.toast(tr(
    'tokensaver.ai stuurt anonieme foutmeldingen en gebruikstellingen met een willekeurig installatienummer (nooit bestandsinhoud, chattekst of account) om de plugin te verbeteren. Uitzetten: /tokensaver meld uit',
    'tokensaver.ai sends anonymous error reports and usage counts with a random install number (never file contents, chat text or your account) to improve the plugin. Turn off: /tokensaver reports off',
  ))
  await $.fs.write(merk, '1').catch(() => undefined)
}
// The language the person sees (taal.ts): the choice in LeanMap/taal, else Claude Code's own `language` setting, else English.
const huisVan = async ($: EngineInterface) => (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
// Per Claude account: the counters the panel adds up (savings, cash total, damage, look-back, per request, image reads) belong to the
// account that made them. The account comes from the app (CLAUDE_CODE_ACCOUNT_UUID) or else from the login record; only a short hash of
// it is kept. The files without a suffix are of the account named in LeanMap/eigenaar: the first account seen claims them, so a computer
// with one account keeps its history. Any other account gets its own files, `<name>-a<hash>.json`. No account (API key): no suffix.
const kortHash = (s: string) =>
  [0x811c9dc5, 0x01000193]
    .map(zaad => {
      let h = zaad
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0

      return h.toString(16).padStart(8, '0')
    })
    .join('')
// The short hash of this process's account (see above), or '' when there is no account.
const accountId = async ($: EngineInterface): Promise<string> => {
  let uuid: unknown = await $.env.get('CLAUDE_CODE_ACCOUNT_UUID')
  if (typeof uuid !== 'string' || !uuid) {
    try {
      const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
      uuid = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: { accountUuid?: unknown } }).oauthAccount?.accountUuid
    } catch {
      uuid = ''
    }
  }

  return typeof uuid === 'string' && uuid ? kortHash(uuid) : ''
}
// The uuid and the email of the account that runs this Claude Code, from its config file (oauthAccount). Local only: nothing is sent.
const eigenAccount = async ($: EngineInterface): Promise<{ uuid: string; email: string }> => {
  try {
    const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
    const o = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: { accountUuid?: unknown; emailAddress?: unknown } }).oauthAccount
    return { uuid: typeof o?.accountUuid === 'string' ? o.accountUuid : '', email: typeof o?.emailAddress === 'string' ? o.emailAddress : '' }
  } catch {
    return { uuid: '', email: '' }
  }
}
// LeanMap/accounts.json: account uuid -> email, merged at each session start. Local only.
const accountsPad = async ($: EngineInterface) => `${await map($)}/LeanMap/accounts.json`
const leesAccounts = async ($: EngineInterface): Promise<Record<string, string>> => {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await accountsPad($)))
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, string>) : {}
  } catch {
    return {}
  }
}
const bewaarAccount = async ($: EngineInterface) => {
  const { uuid, email } = await eigenAccount($)
  if (!uuid || !email) return
  const oud = await leesAccounts($)
  if (oud[uuid] === email) return
  await $.fs.write(await accountsPad($), JSON.stringify({ ...oud, [uuid]: email })).catch(() => undefined)
}
// LeanMap/samengevoegd.json: every merge or take-over, appended to. null when the file is there but could not be read (then nothing is written over it).
const samenPad = async ($: EngineInterface) => `${await map($)}/LeanMap/samengevoegd.json`
const leesSamen = async ($: EngineInterface): Promise<Samenvoeging[] | null> => {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await samenPad($)))
    return Array.isArray(j) ? (j as Samenvoeging[]) : []
  } catch (e) {
    // busy: nothing is written over the file; otherwise (not there yet, or not a list) the file starts empty, as the other books do
    return /EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e)) ? null : []
  }
}
const schrijfSamen = async ($: EngineInterface, s: Omit<Samenvoeging, 't'>) => {
  const lijst = await leesSamen($)
  if (!lijst) return
  const nu = await $.clock.now().catch(() => Date.now())
  lijst.push({ ...s, t: new Date(nu).toISOString() })
  await $.fs.write(await samenPad($), JSON.stringify(lijst)).catch(() => undefined)
}
let eigenNu: string | undefined
const eigen = async ($: EngineInterface) => {
  if (eigenNu !== undefined) return eigenNu
  const id = await accountId($)
  if (!id) return (eigenNu = '')
  const pad = `${await map($)}/LeanMap/eigenaar`
  let wie = ''
  try {
    wie = (await $.fs.read(pad)).trim()
  } catch (e) {
    if (/EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e))) return '' // busy: ask again next time, claim nothing
  }
  if (!/^[0-9a-f]{16}$/.test(wie)) {
    await $.fs.write(pad, id).catch(() => undefined)
    wie = id
  }
  // a second account leaves a mark, so the owner's chats too can say that the sum they show is of one account (isMeerAccounts)
  if (wie !== id && !(await $.fs.read(await meerPad($)).then(() => true, () => false))) await $.fs.write(await meerPad($), '1').catch(() => undefined)

  return (eigenNu = wie === id ? '' : `-a${id}`)
}
const meerPad = async ($: EngineInterface) => `${await map($)}/LeanMap/meer-accounts`
/** More than one Claude account counts on this computer: each has its own sum, and the band says so. */
const isMeerAccounts = async ($: EngineInterface) => (await eigen($)) !== '' || (await $.fs.read(await meerPad($)).then(() => true, () => false))
const taalPad = async ($: EngineInterface) => `${await map($)}/LeanMap/${TAAL_BESTAND}`
const leesTaal = async ($: EngineInterface): Promise<Taal> => {
  const k = leesKeuze(await $.fs.read(await taalPad($)).catch(() => ''))
  const x = k ?? kiesTaal(null, await $.fs.read(`${await huisVan($)}/.claude/settings.json`).catch(() => ''))
  zetTaal(x)

  return x
}
// The switch as the file has it now: at the start, at every message of the user, at the command and every ten seconds.
const leesVers = async ($: EngineInterface) => {
  try {
    uitNu = (await $.fs.read(await bestand($))).trim() === '1'
  } catch {
    uitNu = false
  }

  return uitNu
}
// The switch as last read: no call to the host, so a flood of tools does not wait on it.
const lees = async ($: EngineInterface) => uitNu ?? leesVers($)
const zet = async ($: EngineInterface, nieuw: boolean) => {
  await $.fs.write(await bestand($), nieuw ? '1' : '0')
  uitNu = nieuw
  await update($, uit, () => nieuw)
  await ververs($).catch(() => false)
  await zetVenster($).catch(() => undefined) // off puts back the compaction window there was without the plugin
}
// Saved = without the saver minus with it; both scripts keep the numbers (estimates) per chat and in total.
const winst = async ($: EngineInterface, pad: string) => {
  try {
    const t = JSON.parse(await $.fs.read(pad)) as Record<string, unknown>
    const g = (k: string) => (Number.isFinite(t[k]) ? (t[k] as number) : 0)
    return { in: g('inZ') - g('inG'), uit: g('uitZ') - g('uitG'), beeld: g('inB') }
  } catch {
    return { in: 0, uit: 0, beeld: 0 }
  }
}
const chatId = async ($: EngineInterface) => (await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)
const van = async ($: EngineInterface, staart: string) => {
  const m = await map($)
  const l = await Promise.all(TELLERS.map(([, x]) => x).map(x => winst($, `${m}/${x}${staart}.json`)))
  return { in: l.reduce((n, x) => n + x.in, 0), uit: l.reduce((n, x) => n + x.uit, 0), beeld: l.reduce((n, x) => n + x.beeld, 0) }
}

// The dollars: per chat a file with the rows the amount is made of (geld.ts), and one file with the sum of all chats.
let kas: Geld | null = null
let inTotaal = 0 // dollars of this chat that the sum of all chats already holds
let vuil = false
const laadKas = async ($: EngineInterface): Promise<Geld> => {
  if (kas) return kas
  try {
    const o: unknown = JSON.parse(await $.fs.read(`${await map($)}/LeanMap/geld-${await chatId($)}.json`))
    if (isGeld(o)) {
      inTotaal = o.usd
      // never more open than the day book's parts hold: what they lack would be booked as saved again with every request (G08)
      kas = kapOpen(o, await beginDelen($))

      return kas
    }
  } catch {
    // first time
  }
  // A chat that began before the dollars were counted: only what is saved from now on counts.
  const oud = await $.session.turns().then(n => n > 0, () => true)
  const nu = oud ? await van($, `-${await chatId($)}`) : { in: 0, uit: 0 }
  inTotaal = 0
  kas = leegGeld(dagVan(await $.clock.now()), nu.in, nu.uit)

  return kas
}
const leesTotaal = async ($: EngineInterface) => {
  try {
    const o = JSON.parse(await $.fs.read(`${await map($)}/LeanMap/geld${await eigen($)}.json`)) as { usd?: unknown; sinds?: unknown }
    if (Number.isFinite(o.usd) && typeof o.sinds === 'string') return { usd: o.usd as number, sinds: o.sinds }
  } catch {
    // first time
  }

  return null
}
// The sum of all chats (of this account): what the file holds plus what this chat has not yet added to it.
const meetTotaal = async ($: EngineInterface) => {
  const [tot, t, perAccount] = await Promise.all([van($, ''), leesTotaal($), isMeerAccounts($)])
  const g = await laadKas($)

  // the dollars from the day book, as the panel shows them: one source, so both give the same amount; the cash files (t) keep the
  // per-chat rows, and are the fallback before the day book has a day
  const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaar), await vandaag($))
  // one definition, in the band and as the panel's main number: what tokensaver's own technique counted live (eigen), never a setting
  const boekUsd = sb.totaal.eigen.api + sb.totaal.eigen.abo + sb.totaal.eigen.onbekend
  const heeftBoek = sb.sinds !== ''

  return { totIn: tot.in, totUit: tot.uit, totBeeld: tot.beeld, totUsd: heeftBoek ? boekUsd : (t?.usd ?? 0) + g.usd - inTotaal - (g.modelUsd ?? 0), sinds: heeftBoek ? sb.sinds : (t?.sinds ?? g.sinds), ...(perAccount ? { perAccount } : {}) }
}
const meet = async ($: EngineInterface): Promise<Stand> => {
  const [chat, tot] = await Promise.all([van($, `-${await chatId($)}`), meetTotaal($)])

  return { chatIn: chat.in, chatUit: chat.uit, chatBeeld: chat.beeld, chatUsd: (await laadKas($)).usd - ((await laadKas($)).modelUsd ?? 0), ...tot }
}
const getal = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, taal() === 'en' ? ',' : '.')
const bedrag = (usd: number) => (usd < -0.004 ? tr(`${dollar(-usd)} extra kosten`, `${dollar(-usd)} extra cost`) : tr(`${dollar(Math.max(usd, 0))} bespaard`, `${dollar(Math.max(usd, 0))} saved`))
const tokens = (n: number) => (n < 0 ? tr(`${getal(-n)} tokens meer`, `${getal(-n)} more tokens`) : tr(`${getal(n)} tokens minder`, `${getal(n)} fewer tokens`))
const datum = (s: string) => s.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$2-$1')
// Dollars at the official API prices: what the tokens left out would have cost to write to and read from the cache.
// the band above the prompt: short, the amounts only (the token count is in /tokensaver and in the panel)
// The sum is of the chats of one Claude account. With one account on the computer that is all chats; with more, the name says whose.
const alle = (x: Stand) => (x.perAccount ? tr('dit account', 'this account') : tr('alle chats', 'all chats'))
const balk = (isUit: boolean, x: Stand) =>
  tr(
    `${isUit ? 'uit' : 'aan'} · deze chat ${bedrag(x.chatUsd)} · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` sinds ${datum(x.sinds)}` : ''}`,
    `${isUit ? 'off' : 'on'} · this chat ${bedrag(x.chatUsd)} · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` since ${datum(x.sinds)}` : ''}`,
  )
const cijfers = (x: Stand) =>
  tr(
    `deze chat ${bedrag(x.chatUsd)} (${tokens(x.chatIn + x.chatUit)}) · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` sinds ${datum(x.sinds)}` : ''}`,
    `this chat ${bedrag(x.chatUsd)} (${tokens(x.chatIn + x.chatUit)}) · ${alle(x)} ${bedrag(x.totUsd)}${x.sinds ? ` since ${datum(x.sinds)}` : ''}`,
  )
// Reads the counters again and shows them; true when this chat's numbers changed.
const ververs = async ($: EngineInterface) => {
  const nu = await meet($)
  const was = await read($, stand)
  if (JSON.stringify(was) !== JSON.stringify(nu)) await update($, stand, () => nu)
  $.ui.status(`tokensaver.ai: ${bedrag(nu.chatUsd)}`)
  return was.chatIn !== nu.chatIn || was.chatUit !== nu.chatUit
}
// Every ten seconds: what the other chats saved meanwhile, so every chat of an account shows the same sum. Until 0.61.1 the band
// kept the sum of the end of its chat's last turn, and a chat at rest showed an old one. This chat's own numbers stay as they were:
// ververs brings those at the end of its turn, and says them in the log.
const verversTotaal = async ($: EngineInterface) => {
  const tot = await meetTotaal($)
  const was = await read($, stand)
  const { perAccount: _oud, ...rest } = was
  const naar: Stand = { ...rest, ...tot }
  if (JSON.stringify(was) !== JSON.stringify(naar)) await update($, stand, ({ perAccount: _weg, ...nu }) => ({ ...nu, ...tot }))
}
// A feature the rules name as paid, on a plan that has to pay, without credit or licence: off (licentie.ts). The rules are the
// plugin's own unless a licence signed by the seller is in LeanMap/licentie.json.
const licentiePad = async ($: EngineInterface) => `${await map($)}/LeanMap/licentie.json`
const licentie = async ($: EngineInterface) => geldend((await echt($))?.licentie ?? null)
// Which features are open here, worked out at most every 30 seconds (it is asked for every tool description) and again at once
// after the credit or licence changed (openWeg). Also written to LeanMap/open.json: kaart-hook.mjs and the kaart and lean-browser
// scripts run outside the engine and read it there; without that file they keep the technique off.
let openCache: { t: number; open: ReadonlySet<string> } | null = null
let openGeschreven = ''
let openGemeld = false
let onzeker = 0
/** Once per start, in the day log: what the credit stood at when the open features were first worked out (numbers only). */
const logTegoed = async ($: EngineInterface, open: number, zeker: boolean) => {
  try {
    const { echt: e, tekst } = await echtVan($)
    const ruw = leesTegoed(tekst)
    const t = echtTegoed(ruw, e ?? { codes: [], licentie: null }, await $.clock.now())
    await logRegel($, { k: 'tegoed', open, zeker: zeker ? 1 : 0, v: ruw.v, saldo: Math.round(saldo(t) * 100) / 100, codes: ruw.v === 1 ? ruw.codes.length : 0, licentie: e?.licentie ? 1 : 0, node: e ? 1 : 0 })
  } catch {
    // the log is not worth a failure
  }
}
const openWeg = () => {
  openCache = null
}
const openHier = async ($: EngineInterface): Promise<ReadonlySet<string>> => {
  const nu = await $.clock.now()
  if (openCache && nu - openCache.t < 30_000) return openCache.open
  const l = await licentie($)
  const lijst: string[] = l.betaald.length === 0 ? FUNCTIES.map(([f]) => f) : openNu(l, planVoor(await leesBron($).catch(() => ''), planNu), await vandaag($), saldo(await leesTegoedHier($)))
  // an unsure read (see leesTegoedTekst) is asked again within two seconds and not written for the scripts outside the engine
  // at most five times in a row: a file that stays broken, or node that cannot run here at all, then counts as it is read
  const zeker = tegoedZeker || l.betaald.length === 0 || onzeker >= 5
  onzeker = zeker ? 0 : onzeker + 1
  openCache = { t: zeker ? nu : nu - 28_000, open: new Set(lijst) }
  // only where something is paid: with everything free the credit changes nothing
  if (!openGemeld && l.betaald.length > 0) {
    openGemeld = true
    void logTegoed($, lijst.length, zeker)
  }
  const tekst = JSON.stringify({ open: lijst })
  if (zeker && tekst !== openGeschreven) {
    openGeschreven = tekst
    await $.fs.write(`${await map($)}/LeanMap/open${await eigen($)}.json`, tekst).catch(() => undefined)
  }

  return openCache.open
}
const magHier = async ($: EngineInterface, f: Functie) => {
  try {
    return (await openHier($)).has(f)
  } catch {
    return true
  }
}
/** Off for this feature: the whole saver switched off, or the feature not open (no credit, no licence). */
const uitVoor = async ($: EngineInterface, f: Functie) => (await lees($)) || !(await magHier($, f))
// Credit bought in advance (tegoed.ts): opens the paid features while there is any; each counted saving takes its share off.
// Per Claude account (eigen, as verbruik and abo): the balance at the server is the account's, and its proof only counts for that
// account. One file for two accounts made each chat reject the other's balance: $0 and the technique off (11 Dec, two accounts).
const tegoedPad = async ($: EngineInterface) => `${await map($)}/LeanMap/tegoed${await eigen($)}.json`
const tekstenPad = async ($: EngineInterface) => `${await map($)}/LeanMap/teksten.json`
// Another chat may be writing the credit file at the very moment this one reads it: after a reload of the plugin all chats start
// together and each writes the balance it fetched. A plain write is not one step, so a reader can find the file empty or cut off
// (fs.write), and until 0.61.6 that read counted as "no credit": the paid parts closed in that chat. Now the file is written whole
// (schrijfHeel) and a read that fails or finds it empty or cut off is done again; when it stays so, the last good read of this chat
// counts, and without one the answer is marked unsure (zeker false) so it is not kept.
const heelJson = (tekst: string) => {
  try {
    JSON.parse(tekst)
    return true
  } catch {
    return false
  }
}
// read again at once: a write of this small file takes far less than one round of a read (no clock: a test's clock stands still)
const TEGOED_POGINGEN = 8
let tegoedGoed: string | null = null
const leesTegoedTekst = async ($: EngineInterface, pad: string): Promise<{ tekst: string; zeker: boolean }> => {
  let tekst = ''
  for (let i = 0; i < TEGOED_POGINGEN; i++) {
    let gelezen: string | null = null
    try {
      gelezen = await $.fs.read(pad)
    } catch {
      // not there at all: no credit file yet, sure; there but not readable now (busy): again
      if (!(await $.fs.stat(pad).then(() => true, () => false))) return { tekst: '', zeker: true }
    }
    if (gelezen !== null) {
      tekst = gelezen
      if (tekst.trim() !== '' && heelJson(tekst)) {
        tegoedGoed = tekst
        return { tekst, zeker: true }
      }
    }
  }

  return tegoedGoed !== null ? { tekst: tegoedGoed, zeker: true } : { tekst, zeker: false }
}
/** Writes a small file (the credit, the lessons) in one step (a new file moved over it); where that cannot be done, as a plain write as before. */
const schrijfHeel = async ($: EngineInterface, pad: string, tekst: string) => {
  const tmp = `${pad}.${(await $.clock.now()).toString(36)}${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    await $.fs.write(tmp, tekst)
    await $.fs.rename(tmp, pad)
    return
  } catch {
    await $.fs.remove(tmp).catch(() => undefined)
  }
  await $.fs.write(pad, tekst)
}
const leesTegoedRuw = async ($: EngineInterface) => leesTegoed((await leesTegoedTekst($, await tegoedPad($))).tekst)
// Every change of the credit file goes through here: the file is read again, changed in one step without waiting for anything, and
// written at once; the changes of this chat wait for each other. Until 0.61.1 a writer read the file, waited for other things (node,
// the subscription file, the server) and then wrote what it had worked out from the old read. A balance another chat had fetched
// meanwhile then got this chat's old "taken off here" (charged twice), or what the other chat had taken off was lost.
// Another chat is another process and there is no lock between them: it can still write between this read and this write. That
// loses at most one small share, and a balance written over comes back with the next answer of the server (it counts each n once).
let tegoedRij: Promise<unknown> = Promise.resolve()
const opTegoed = <T,>($: EngineInterface, f: (ruw: Tegoed, tekst: string) => { nieuw: Tegoed | null; uit: T }): Promise<T> => {
  const stap = tegoedRij.then(async () => {
    const pad = await tegoedPad($)
    const { tekst } = await leesTegoedTekst($, pad)
    const r = f(leesTegoed(tekst), tekst)
    if (r.nieuw) {
      const { verlopen: _weg, ...opslag } = r.nieuw
      const nieuw = JSON.stringify(opslag)
      await schrijfHeel($, pad, nieuw)
      tegoedGoed = nieuw
    }

    return r.uit
  })
  tegoedRij = stap.catch(() => undefined)

  return stap
}
/** Changes the credit file: `f` gets the file as it is now and gives what to write, or null to leave it as it is. */
const wijzigTegoed = ($: EngineInterface, f: (ruw: Tegoed) => Tegoed | null) => opTegoed<null>($, ruw => ({ nieuw: f(ruw), uit: null }))
// What is signed for this computer (codes with the server's proof, a licence), checked by node (tegoed.mjs) only when one of the two
// files changed. When node cannot be run: no codes and no licence, not cached, so the next call tries again. `tekst`: the credit
// file as it was read for the check; what node found counts for that text only.
let echtNu: { sleutel: string; echt: Echt; tekst: string } | null = null
/** False while the last read of the credit file found it unreadable and this chat had no good read before: then what is open is not kept. */
let tegoedZeker = true
/** Node reads the credit file itself, a moment after `tekst` was read: whether it checked the same balance. */
const isZelfdeStand = (tekst: string, e: Echt) => {
  const t = leesTegoed(tekst)

  return t.v !== 2 || !t.stand || !e.stand || e.stand.n === t.stand.n
}
/**
 * Another chat can write a new balance while node checks (about half a second). The numbers then differ, and until 0.61.31 that
 * counted as no credit: "credit used up" with $8 left, and the paid parts closed (22 Dec). Now the file is read again and, when that
 * is not what node checked either, checked again; after three times the last good check of this chat counts.
 */
const echtVan = async ($: EngineInterface, poging = 1): Promise<{ echt: Echt | null; tekst: string }> => {
  const [tp, lp] = [await tegoedPad($), await licentiePad($)]
  const { tekst, zeker } = await leesTegoedTekst($, tp)
  tegoedZeker = zeker
  // teksten.json (the server's signed texts) sits beside tegoed.json; node reads it itself, but a changed file must not be served from the cache
  const rest = `\u0000${await $.fs.read(lp).catch(() => '')}\u0000${await $.fs.read(await tekstenPad($)).catch(() => '')}`
  const sleutel = `${tekst}${rest}`
  if (sleutel === '\u0000\u0000') return { echt: { codes: [], licentie: null }, tekst }
  if (echtNu?.sleutel === sleutel) return { echt: echtNu.echt, tekst }
  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'alles', tp, lp], { timeoutMs: 20_000 }).catch(() => null)
  const e = r && r.exitCode === 0 ? leesEchtUit(r.stdout) : null
  if (e && !isZelfdeStand(tekst, e)) {
    const na = await leesTegoedTekst($, tp)
    if (na.zeker && leesTegoed(na.tekst).stand && isZelfdeStand(na.tekst, e)) {
      echtNu = { sleutel: `${na.tekst}${rest}`, echt: e, tekst: na.tekst }
      return { echt: e, tekst: na.tekst }
    }
    if (poging < 3) return echtVan($, poging + 1)
    if (echtNu) return { echt: echtNu.echt, tekst: echtNu.tekst }
    tegoedZeker = false
    return { echt: e, tekst }
  }
  if (e) echtNu = { sleutel, echt: e, tekst }
  // node could not be run or answered nothing (many chats starting at once): not "no credit" for long; the last check of the same files counts
  else if (echtNu) return { echt: echtNu.echt, tekst }
  else tegoedZeker = false

  return { echt: e, tekst }
}
const echt = async ($: EngineInterface): Promise<Echt | null> => (await echtVan($)).echt
/** The server's texts as they count now: the ones node found signed and not yet expired; null otherwise. Never throws. */
const tekstenHier = async ($: EngineInterface): Promise<Record<string, string> | null> => {
  try {
    const t = (await echtVan($)).echt?.teksten
    if (!t || !(Date.parse(t.tot) > (await $.clock.now()))) return null

    return t.teksten
  } catch {
    return null
  }
}
/** Below this much credit the person is told once and the overview shows the buy button. */
const BIJNA_OP = 0.5
/** The credit as it counts here: only codes with a good proof, of the file as node checked it. */
const leesTegoedHier = async ($: EngineInterface) => {
  const { echt: e, tekst } = await echtVan($)

  return echtTegoed(leesTegoed(tekst), e ?? { codes: [], licentie: null }, await $.clock.now())
}
type Geboekt = { voor: number; r: { tegoed: Tegoed; isOp: boolean } }
// Only while something is paid and this plan has to pay: with everything free there is nothing to take off.
const boekTegoed = async ($: EngineInterface, erbij: SpaarBoek) => {
  const l = await licentie($)
  if (!moetBetalen(l, planVoor(await leesBron($).catch(() => ''), planNu))) return
  // the abo first: after that nothing is waited for between looking at the credit file and writing it
  const abo = await leesAbo($)
  // nothing saved and nothing cost: no need to open the file
  const los = afrekening(erbij, abo, planNu, 0)
  if (los.bedrag === 0 && los.kostOpen === 0) return
  const dag = await vandaag($)
  let uit: Geboekt | 'anders' | null = 'anders'
  // node checks the file a moment after it was read here; when another chat wrote it meanwhile, the check is of another file: again
  for (let i = 0; i < 3 && uit === 'anders'; i++) {
    const gezien = await echtVan($)
    const e = gezien.echt
    if (!e) return
    const nu = await $.clock.now()
    uit = await opTegoed<Geboekt | 'anders' | null>($, (ruw, tekst) => {
      if (tekst !== gezien.tekst) return { nieuw: null, uit: 'anders' }
      const t = echtTegoed(ruw, e, nu)
      // costs of an earlier settlement without saving come off this one first (tegoed.ts afrekening); what stays negative is carried on
      // the 5% part: what the stored credit still has at 5% (tegoed.ts afrekening); without `oud` everything is at 5%
      const a = afrekening(erbij, abo, planNu, ruw.kostOpen ?? 0, oudOver(ruw))
      const open = a.kostOpen > 0 ? { kostOpen: a.kostOpen } : {}
      const { kostOpen: _k, ...ruwZonder } = ruw
      const r = schrijfAf(t, a.bedrag, dag)
      if (r.tegoed === t) return (ruw.kostOpen ?? 0) === a.kostOpen ? { nieuw: null, uit: null } : { nieuw: { ...ruwZonder, ...open }, uit: null }
      // only what was taken off changes: the rest of the file stays as it is (v2: lokaalAf, sent on to the server by stuurAf)
      const af = ruw.v === 2 ? { lokaalAf: r.tegoed.lokaalAf ?? 0 } : { af: r.tegoed.af }

      return { nieuw: { ...ruwZonder, ...open, ...af, opGemeld: r.tegoed.opGemeld, ...(r.tegoed.perDag ? { perDag: r.tegoed.perDag } : {}) }, uit: { voor: saldo(t), r } }
    })
  }
  if (uit === null || uit === 'anders') return
  const { voor, r } = uit
  openWeg()
  if (r.tegoed.v === 2 && (r.tegoed.lokaalAf ?? 0) > 0) await afTijden($)
  if (r.tegoed.v === 2 && moetAfsturen(r.tegoed, await $.clock.now(), laatstAf, afNietVoor, afGelukt)) void stuurAf($).catch(() => undefined)
  const na = saldo(r.tegoed)
  if (!r.isOp && voor >= BIJNA_OP && na < BIJNA_OP && na > 0) $.ui.toast(tr(`tokensaver.ai: je tegoed is bijna op (nog ${dollar(na)}). Tegoed kopen: ${koopAdres()}`, `tokensaver.ai: your credit is nearly used up (${dollar(na)} left). Buy credit: ${koopAdres()}`))
  if (r.isOp) $.ui.toast(tr(`tokensaver.ai: je tegoed is op: de tokensaver-techniek staat uit. Tegoed kopen: ${koopAdres()}`, `tokensaver.ai: your credit is used up: tokensaver's technique is off. Buy credit: ${koopAdres()}`))
}
/** The buy page in the language the plugin speaks (the shop would otherwise follow the browser's language). */
// The ticket per account (tegoed.mjs kaartje), added to the buy address as k; empty when none could be had (then no k, never an error).
const koopAdres = () => `${KOOP}?taal=${taal()}&van=plugin${koopTicket ? `&k=${encodeURIComponent(koopTicket)}` : ''}` // van=plugin: the server counts buy clicks from the plugin apart from the site's
/** The buy page in the browser; where that cannot open (Claude Code 2.1.345 refuses $.ui.browse), its address on the clipboard of
 * the surface that was pressed and in a toast. The panel also draws the address as a Link, which every surface opens itself. */
const koop = async ($: EngineInterface, surface?: string) => {
  // the desktop app on 2.1.345 never answered: no browser, no toast (13 Dec). So at most two seconds, then the copy and the toast.
  const r = await Promise.race([
    Promise.resolve()
      .then(() => $.ui.browse({ url: koopAdres() }))
      .catch(() => null),
    $.clock.sleep(2000).then(
      () => null,
      () => null,
    ),
  ])
  if (r?.isOpened) return
  const kop = await $.ui.copy({ text: koopAdres(), ...(surface ? { surface } : {}) } as Parameters<typeof $.ui.copy>[0]).then(r => !!(r as { isCopied?: boolean })?.isCopied, () => false)
  $.ui.toast(
    kop
      ? tr(`Open ${koopAdres()} in je browser (het adres staat op je klembord).`, `Open ${koopAdres()} in your browser (the address is on your clipboard).`)
      : tr(`Open ${koopAdres()} in je browser.`, `Open ${koopAdres()} in your browser.`),
  )
}
// Credit per account (tegoed.ts v2): the balance lives at the server. At the start of a session the plugin asks it (not waiting for
// it); a v1 file is first moved to the account once (/tegoed/migreer) and kept as tegoed.v1.json. As long as the server does not know
// these routes (404, or no connection while there is no v2 balance yet) nothing changes: the v1 file keeps working as before.
let laatstAf = 0
/** Until when the server said to wait after it refused a send for being too soon (429 with wacht, in seconds). */
let afNietVoor = 0
/** The last send the server took (ms): it takes one per computer every AF_WACHT. */
let afGelukt = 0
/** The last send and the server's wait, shared by every chat on this computer: the server counts per computer, and with ten chats
 * open each keeping its own wait still sent ten times as often (10 Dec: 1018 refusals on 0.61.8). */
const afTijdPad = async ($: EngineInterface) => `${await map($)}/LeanMap/tegoed-af${await eigen($)}.json`
const afTijden = async ($: EngineInterface) => {
  try {
    const j = JSON.parse(await $.fs.read(await afTijdPad($))) as { laatst?: unknown; nietVoor?: unknown }
    const nu = await $.clock.now()
    if (typeof j.laatst === 'number') laatstAf = Math.max(laatstAf, Math.min(j.laatst, nu))
    if (typeof j.nietVoor === 'number') afNietVoor = Math.max(afNietVoor, Math.min(j.nietVoor, nu + 3600_000))
    if (typeof j.gelukt === 'number') afGelukt = Math.max(afGelukt, Math.min(j.gelukt, nu))
  } catch {}
}
const bewaarAfTijden = async ($: EngineInterface) =>
  $.fs.write(await afTijdPad($), JSON.stringify({ laatst: laatstAf, nietVoor: afNietVoor, gelukt: afGelukt })).catch(() => undefined)
let standBezig = false
let verlopenGemeld = false
let teVeelGemeld = false
/** Runs hooks/tegoed.mjs with a v2 command and reads its stand line; no answer counts as no connection. */
// An argument may be a list (flattened here): a call that passes $ may not use a spread argument.
const tegoedNode = async ($: EngineInterface, ...args: (string | string[])[]): Promise<StandUit | StandFout> => {
  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, ...args.flat()], { timeoutMs: 60_000 }).catch(() => null)

  return leesStandUit(r?.stdout ?? '')
}
/** The buy ticket for this account: asked once the balance is known, and again while it is missing. Failure leaves it empty. */
// One ask at a time and at most one a minute: a server without the route, or one that refuses, is not asked again at every render.
let kaartjeBezig = false
let kaartjeNa = 0
const haalKaartje = async ($: EngineInterface, opnieuw = false) => {
  if (koopTicket || !BETALEN_AAN || kaartjeBezig) return
  const nu = await $.clock.now()
  if (!opnieuw && nu < kaartjeNa) return
  kaartjeBezig = true
  kaartjeNa = nu + 60_000
  try {
    const pad = await tegoedPad($)
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'kaartje', pad, await vandaag($), ...(await overzichtArg($))], { timeoutMs: 60_000 }).catch(() => null)
    const m = /"kaartje"\s*:\s*"([A-Za-z0-9_-]{1,40})"/.exec(r?.stdout ?? '')
    if (m) koopTicket = m[1] ?? ''
  } catch {
  } finally {
    kaartjeBezig = false
  }
}
/** While the settings pane is open: the balance once a minute (and the ticket while missing). Stops at the first minute the pane is shut. */
const paneelTikken = ($: EngineInterface): void => {
  paneelVerversen = $.clock.after(60_000, async () => {
    paneelVerversen = null
    const open = await $.ui.panes().then(l => l.some(q => q.id === PANEEL), () => false)
    if (!open) return
    await haalStand($).catch(() => undefined)
    if (!koopTicket) await haalKaartje($)
    // a redraw during the wait above may have started the next round already: a second clock here would double them every minute
    if (!paneelVerversen) paneelTikken($)
  })
}
// The Overview tab's numbers go with the balance check, for the owner's dashboard: numbers and the version only (no names, paths or
// text), as base64url JSON in one argument (safe on a Windows command line). Whatever fails here, the check goes without them.
const overzichtArg = async ($: EngineInterface): Promise<string[]> => {
  try {
    const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaar), await vandaag($))
    const som = (v: { api: number; abo: number; onbekend: number }) => v.api + v.abo + v.onbekend
    const r = (n: number) => Math.round(n * 1e4) / 1e4
    const v = await eigenVersie($)
    const per = (x: Record<string, number>, sleutels: readonly string[]) => Object.fromEntries(sleutels.filter(k => (x[k] ?? 0) !== 0).map(k => [k, r(x[k] ?? 0)]))
    const o = {
      ...(/^[0-9A-Za-z.-]{1,20}$/.test(v) ? { v } : {}),
      dag: await vandaag($),
      te: r(som(sb.totaal.eigen)),
      ti: r(som(sb.totaal.instelling)),
      we: r(som(sb.week.eigen)),
      wi: r(som(sb.week.instelling)),
      ve: r(som(sb.vandaag.eigen)),
      tk: Math.round(sb.totaal.tokens),
      wk: Math.round(sb.week.tokens),
      d: per(sb.totaal.onderdeel, ONDERDELEN.map(([k]) => k)),
      g: per(sb.totaal.schatting, [GESCHAT, GESCHAT_MODEL, GESCHAT_ZELF, GESCHAT_FABLE]),
      gw: per(sb.week.schatting, [GESCHAT, GESCHAT_MODEL, GESCHAT_ZELF, GESCHAT_FABLE]),
    }
    const tekst = JSON.stringify(o)
    if (tekst.length > 1024 || !/^[ -~]*$/.test(tekst)) return []

    // without btoa in this runtime: the same text as hex (it starts with 7b, the brace)
    return [typeof btoa === 'function' ? btoa(tekst).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') : [...tekst].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')]
  } catch {
    return []
  }
}
/** A new balance into the file as it is now (another chat may have written meanwhile). */
const neemStand = async ($: EngineInterface, u: StandUit, extra: (t: Tegoed) => Tegoed = x => x) => {
  await wijzigTegoed($, ruw => extra(pasStandToe(ruw, u)))
  openWeg()
  verlopenGemeld = false
}
const meldFout = ($: EngineInterface, u: StandFout) => {
  if (u.teVeel && !teVeelGemeld) {
    teVeelGemeld = true
    $.ui.toast(`tokensaver.ai: ${u.fout}`)
  }
}
/** The balance from the server (settling what was taken off here); the first time also the move of a v1 file. */
const haalStand = async ($: EngineInterface) => {
  if (!BETALEN_AAN || standBezig) return
  standBezig = true
  try {
    const pad = await tegoedPad($)
    const ruw = await leesTegoedRuw($)
    if (ruw.v === 1 && ruw.codes.some(c => c.bewijs)) {
      const u = await tegoedNode($, 'migreer', pad)
      if (!('stand' in u) || u.stand === undefined) return meldFout($, u)
      // the v1 file is kept as it was; what was taken off meanwhile stays taken off here (naarV2, on the file as it is now)
      const tekst = await $.fs.read(pad).catch(() => '')
      if (leesTegoed(tekst).v === 1) {
        await $.fs.write(`${await map($)}/LeanMap/tegoed${await eigen($)}.v1.json`, tekst)
        await wijzigTegoed($, x => (x.v === 1 ? naarV2(x, u) : null))
        openWeg()
      }
    }
    const u = await tegoedNode($, 'tegoedstand', pad, await vandaag($), await overzichtArg($))
    if ('stand' in u && u.stand !== undefined) {
      const tekst = await $.fs.read(pad).catch(() => '')
      if (leesTegoed(tekst).v === 1) {
        // no credit yet on this computer (v1 without codes): the account model from now on; an existing file is kept as it was.
        // A code that came in meanwhile (typed in another chat) is not on the account: the file stays v1 and the next start moves it.
        if (tekst) await $.fs.write(`${await map($)}/LeanMap/tegoed${await eigen($)}.v1.json`, tekst)
        await wijzigTegoed($, x => (x.v === 2 ? pasStandToe(x, u) : x.codes.some(c => c.bewijs) ? null : naarV2(x, u)))
        openWeg()
      } else await neemStand($, u)
      return
    }
    meldFout($, u)
    await meldVerlopen($)
  } finally {
    standBezig = false
  }
}
/** An expired balance proof: only the free features until the server is reached again, said once. */
const meldVerlopen = async ($: EngineInterface) => {
  const t = await leesTegoedHier($)
  if (t.v !== 2 || !t.verlopen || verlopenGemeld) return
  verlopenGemeld = true
  $.ui.toast(tr('tokensaver.ai: even verbinding nodig met de server van tokensaver.ai voor je tegoed; tot dan staan alleen de gratis onderdelen aan.', 'tokensaver.ai: a connection with the tokensaver.ai server is needed for your credit; until then only the free features are on.'))
}
/** Sends what was taken off here (v2). On failure it stays in lokaalAf and goes with the next send (the n makes it count once). At the
 * end of a session a refusal for being too soon (429) is settled through /tegoed/stand instead, which has no such limit. */
const stuurAf = async ($: EngineInterface, einde = false) => {
  const t = await leesTegoedRuw($)
  if (t.v !== 2 || !t.stand || !((t.lokaalAf ?? 0) > 0)) return
  const pad = await tegoedPad($)
  await afTijden($)
  const nu = await $.clock.now()
  // at the end, inside the server's wait (another chat sent just now): settle through /tegoed/stand at once, without a refused send
  if (einde && (nu < afNietVoor || nu - afGelukt < AF_WACHT)) {
    const w = await tegoedNode($, 'tegoedstand', pad, await vandaag($), await overzichtArg($))
    if (w.stand !== undefined) await neemStand($, w as StandUit)
    return
  }
  laatstAf = nu
  await bewaarAfTijden($)
  const u = await tegoedNode($, 'af', pad, await vandaag($))
  if (u.stand !== undefined) {
    afGelukt = laatstAf
    await bewaarAfTijden($)
    await neemStand($, u as StandUit)
  }
  else if ((u as StandFout).wacht !== undefined) {
    afNietVoor = laatstAf + Math.max(0, Math.min((u as StandFout).wacht as number, 3600)) * 1000
    await bewaarAfTijden($)
  }
  if (u.stand === undefined && einde && (u as StandFout).wacht !== undefined) {
    const w = await tegoedNode($, 'tegoedstand', pad, await vandaag($), await overzichtArg($))
    if (w.stand !== undefined) await neemStand($, w as StandUit)
  }
}
/** Every round of the clock: send on when due; an expired proof asks the balance again (at most every AF_WACHT, as stuurAf). */
const onderhoudTegoed = async ($: EngineInterface) => {
  const t = await leesTegoedHier($)
  if (t.v !== 2) return
  const nu = await $.clock.now()
  if ((t.lokaalAf ?? 0) > 0) await afTijden($)
  if (moetAfsturen(t, nu, laatstAf, afNietVoor, afGelukt)) return stuurAf($)
  if (t.verlopen && nu - laatstAf >= 5 * 60_000) {
    laatstAf = nu
    await haalStand($)
  }
}
// The welcome credit: once per computer and Claude account (the server keeps both), asked by itself when something here has to be
// paid for and there is neither credit nor a code. LeanMap/welkom marks that it was had or refused for good; a lost connection tries
// again at the next start.
let welkomBezig = false
// The balance and welcome asked at the start of a session, still on its way: the first message of a fresh install waits for it
// (at most TEGOED_WACHT_MS), since the server's signed texts (teksten.json) and the credit that opens the paid parts come with it.
// 7 s, not 10: the whole turn.complete hook has a 10 s budget, and a wait of the full 10 s would use all of it.
let tegoedStart: Promise<unknown> | null = null
const TEGOED_WACHT_MS = 7_000
const wachtOpTegoedStart = async ($: EngineInterface) => {
  const p = tegoedStart
  if (!p) return
  await Promise.race([p, $.clock.sleep(TEGOED_WACHT_MS).catch(() => undefined)])
}
const vraagWelkom = async ($: EngineInterface) => {
  if (!BETALEN_AAN || welkomBezig) return
  const merk = `${await map($)}/LeanMap/welkom`
  // the account model: the server says whether this account had its welcome credit; only then and without credit it is asked
  const v2 = await leesTegoedHier($)
  if (v2.v === 2) {
    if (v2.welkom !== false || !v2.stand || saldo(v2) > 0) return
    const l2 = await licentie($)
    if (!moetBetalen(l2, planVoor(await leesBron($).catch(() => ''), planNu))) return
    welkomBezig = true
    try {
      const u = await tegoedNode($, 'welkom', await tegoedPad($))
      if (u.stand !== undefined) {
        await neemStand($, u as StandUit, x => ({ ...x, welkom: true }))
        const na = saldo(await leesTegoedHier($))
        if (na > 0) $.ui.toast(tr(`tokensaver.ai: welkomsttegoed ${dollar(na)}: hiermee staan de betaalde onderdelen aan.`, `tokensaver.ai: welcome credit ${dollar(na)}: this turns the paid parts on.`))
      } else if ((u as StandFout).klaar) await wijzigTegoed($, x => (x.v === 2 ? { ...x, welkom: true } : null))
    } finally {
      welkomBezig = false
    }
    return
  }
  if (await $.fs.read(merk).then(() => true, () => false)) return
  const l = await licentie($)
  if (!moetBetalen(l, planVoor(await leesBron($).catch(() => ''), planNu))) return
  if ((await leesTegoedRuw($)).codes.length > 0) return
  welkomBezig = true
  try {
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'welkom'], { timeoutMs: 60_000 }).catch(() => null)
    if (!r) return
    const u = leesWelkomUit(r.stdout)
    if ('code' in u) {
      await wijzigTegoed($, x => {
        const v = voegCode(x, u.code)

        return v.nieuw ? v.tegoed : null
      })
      await $.fs.write(merk, '1')
      openWeg()
      $.ui.toast(tr(`tokensaver.ai: welkomsttegoed ${dollar(u.code.usd)}: hiermee staan de betaalde onderdelen aan.`, `tokensaver.ai: welcome credit ${dollar(u.code.usd)}: this turns the paid parts on.`))
    } else if (u.klaar) await $.fs.write(merk, '0')
  } finally {
    welkomBezig = false
  }
}
// Automatic top-up (tegoed.ts Bijladen): below the threshold the server pays again with the kept card and sends a new code, already
// bound to this computer. Only on credit that node could check (a failed check is no reason to pay), at most once an hour, one at a time.
let bijlaadBezig = false
const bijlaadZoNodig = async ($: EngineInterface) => {
  if (bijlaadBezig) return
  // without automatic top-ups (nearly always) nothing to check: node is not started
  if (!(await leesTegoedRuw($)).bijladen?.aan) return
  const gezien = await echtVan($)
  const e = gezien.echt
  if (!e) return
  const ruw = leesTegoed(gezien.tekst)
  if (!ruw.bijladen?.aan) return
  // node checked another balance than the one read here (another chat wrote meanwhile): the credit is not known now, and a top-up
  // is a payment, so the next round asks
  if (ruw.v === 2 && ruw.stand && e.stand && e.stand.n !== ruw.stand.n) return
  const nu = await $.clock.now()
  if (!moetBijladen(echtTegoed(ruw, e), nu)) return
  bijlaadBezig = true
  try {
    const pad = await tegoedPad($)
    // the ask is noted first: other chats wait, and a crash does not make it ask again at once
    await wijzigTegoed($, x => (x.bijladen ? { ...x, bijladen: { ...x.bijladen, laatst: nu } } : null))
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'bijladen', pad], { timeoutMs: 60_000 }).catch(() => null)
    const u = r ? leesBijlaadUit(r.stdout) : { fout: tr('Automatisch bijladen kon niet starten.', 'Automatic top-up could not start.'), uit: false }
    if ('code' in u) {
      const nieuw = await leesTegoedRuw($)
      if (!voegCode(nieuw, u.code).nieuw) return
      const st = nieuw.v === 2 && r ? leesStandUit(r.stdout) : null
      if (st && st.stand !== undefined) await neemStand($, st as StandUit, x => voegCode(x, { ...u.code, bewijs: undefined }).tegoed)
      else {
        await wijzigTegoed($, x => {
          const v = voegCode(x, u.code)

          return v.nieuw ? v.tegoed : null
        })
      }
      openWeg()
      $.ui.toast(tr(`tokensaver.ai: automatisch bijgeladen. ${dollar(u.code.betaald)} betaald, ${dollar(u.code.usd)} tegoed erbij.`, `tokensaver.ai: topped up automatically. ${dollar(u.code.betaald)} paid, ${dollar(u.code.usd)} credit added.`))
    } else if (u.uit) {
      const isUit = await opTegoed<boolean>($, x => (x.bijladen ? { nieuw: { ...x, bijladen: { ...x.bijladen, aan: false, fout: u.fout } }, uit: true } : { nieuw: null, uit: false }))
      if (isUit) $.ui.toast(`tokensaver.ai: ${u.fout}`)
    }
  } finally {
    bijlaadBezig = false
  }
}
// The dearest model a subagent may run on: LeanMap/hulpmodel holds "opus", "sonnet" or nothing (no limit). One file for all chats.
const leesGrens = async ($: EngineInterface) => {
  try {
    const t = (await $.fs.read(`${await map($)}/LeanMap/hulpmodel`)).trim()

    return (t === 'opus' || t === 'sonnet') && (await magHier($, 'hulpmodel')) ? t : ''
  } catch {
    return ''
  }
}
const grensTekst = (g: string) => (g ? tr(`Hulpagents draaien hoogstens op ${g}.`, `Subagents run on ${g} at most.`) : tr('Hulpagents draaien op het gevraagde model.', 'Subagents run on the model asked for.'))
const verlaagd = new Map<string, string>() // subagent -> the model it was asked on
let hoofdModelNu = '' // the model the main chat's last request ran on
// Right after a (re)start no request has been answered yet: the model is asked from the session, so images and the
// cost of a compaction do not wait for the first answer. The first answered request sets the exact name.
const zorgModel = async ($: EngineInterface) => {
  if (hoofdModelNu) return
  const m = (await $.session.model().catch(() => '')).toLowerCase()
  const naam = waarde<string>('VOLLE_NAAM', m)
  if (!hoofdModelNu && naam) hoofdModelNu = /^claude-[\w-]+$/.test(m) ? m : naam
}
const zelfLager = new Map<string, string>() // subagent the AI itself asked on a cheaper model -> the main chat's model
// How hard a subagent may think at most: LeanMap/hulpdenken holds "low", "medium" or nothing (no limit). One file for all chats.
// Measured on 4 kinds of short tasks (2 Dec 2026): low against high gave 37% fewer output tokens and the same answers; heavy work was not tried.
const DENK: Record<string, number> = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 }
const leesDenk = async ($: EngineInterface) => {
  try {
    const t = (await $.fs.read(`${await map($)}/LeanMap/hulpdenken`)).trim()

    return (t === 'low' || t === 'medium') && (await magHier($, 'hulpdenken')) ? t : ''
  } catch {
    return ''
  }
}
const denkTekst = (g: string) =>
  g ? tr(`Hulpagents denken hoogstens op niveau ${g === 'low' ? 'laag' : 'middel'}.`, `Subagents think at level ${g} at most.`) : tr('Hulpagents denken op het gevraagde niveau.', 'Subagents think at the level asked for.')
const vrij = new Set<string>() // forks and teammates: they think as they were asked
// What was really used, per day: counted here from each answered request and added to LeanMap/verbruik.json (per account, see eigen), one file for all chats of that account.
// The settings page calculates from it what a limit would have saved.
let teller: Boek = leegBoek()
let tellerVuil = false
// per account, as the other counters: the limit percentage it is calibrated against is the account's own
const boekPad = async ($: EngineInterface) => `${await map($)}/LeanMap/verbruik${await eigen($)}.json`
// the person's own day, not UTC: in the Netherlands the hour after midnight belonged to yesterday
const dagVan = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const vandaag = async ($: EngineInterface) => dagVan(await $.clock.now())
/** What a path's name stands at, for a versioned write: 0 when it is not there, null when that cannot be said now. */
const versieVan = ($: EngineInterface, pad: string) =>
  $.fs.stat(pad).then(
    s => s.version ?? null,
    no => (/ENOENT$/.test(String((no as Error)?.message ?? '')) ? 0 : null),
  )
// A counter file is read, added to and written back. Between the read and the write another chat (or the one-time merge of the old
// terminal counters) may have written it: a plain write then wipes what that one added. So the version is asked before the read and the
// write lands only on that version. False: it did not land, and the caller keeps its booking for the next write. When the version
// cannot be said (null), the write is a plain one, as it always was.
const schrijfAls = async ($: EngineInterface, pad: string, versie: number | null, tekst: string) => {
  if (versie === null) {
    await $.fs.write(pad, tekst)

    return true
  }
  const w = (await $.fs.write(pad, tekst, { ifVersion: versie })) as { isSet?: boolean } | undefined

  return w?.isSet !== false
}
const leesBoek = async ($: EngineInterface): Promise<Boek> => {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await boekPad($)))

    return isBoek(j) ? j : leegBoek()
  } catch {
    return leegBoek()
  }
}
const bewaarBoek = async ($: EngineInterface) => {
  if (!tellerVuil) return
  const erbij = teller
  teller = leegBoek()
  tellerVuil = false
  const pad = await boekPad($)
  const v = await versieVan($, pad)
  if (await schrijfAls($, pad, v, JSON.stringify(voegSamen(await leesBoek($), erbij)))) return
  teller = voegSamen(erbij, teller)
  tellerVuil = true
}
// Subscription or API: the kind of login says it, and only a subscription reports limit windows. Asked once per chat.
let bronNu: Bron | null = null
let planNu = ''
let loginNu: Login = { soort: '', type: '', tier: '', naam: '' }
const leesBron = async ($: EngineInterface): Promise<Bron> => {
  if (bronNu !== null) return bronNu
  let soort = ''
  let heeftLimiet = false
  try {
    soort = (await $.session.identity()).kind ?? ''
  } catch {
    soort = ''
  }
  try {
    heeftLimiet = (await $.session.usage()).rateLimits.some(l => l.kind === 'five_hour' || l.kind === 'seven_day')
  } catch {
    heeftLimiet = false
  }
  try {
    // the plan's name is in the login record the person's own config file keeps (in CLAUDE_CONFIG_DIR when that is set)
    const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) || (await huisVan($))
    const o = (JSON.parse(await $.fs.read(`${cfg}/.claude.json`)) as { oauthAccount?: Record<string, unknown> }).oauthAccount
    const veld = (k: string) => (typeof o?.[k] === 'string' ? (o[k] as string) : '')
    loginNu = { soort, type: veld('organizationType'), tier: veld('organizationRateLimitTier'), naam: veld('planDisplayName') }
  } catch {
    loginNu = { soort, type: '', tier: '', naam: '' }
  }
  planNu = planNaam(loginNu)
  const bron: Bron = heeftLimiet || soort === 'claude.ai' ? 'abo' : soort === '' || soort === 'none' || soort === 'oauth-token' ? '' : 'api'
  if (bron !== '') bronNu = bron // not known yet (no answer from the server): ask again later

  return bron
}
// The plan this chat runs on goes into the reports once per chat, after an answer (the limits are known then), so a plan the plugin does
// not know shows up by itself. When the source is not known after the first answer, the next two are waited for.
let aboPogingen = 0
const meldAbo = async ($: EngineInterface) => {
  if (aboPogingen >= 3) return
  aboPogingen++
  const bron = await leesBron($)
  if (bron === '' && aboPogingen < 3) return
  aboPogingen = 3
  const m = aboMelding(bron, loginNu)
  meldVeilig($, m.t, 'abonnement', m.soort, m.regel)
}
// The source a saving is booked under. On a subscription whose 5-hour or weekly limit is full, work goes on only as extra usage, paid
// per token: those savings are real dollars, so they count as API (and the credit takes 5% of them, tegoed.ts). Asked at most once a minute.
let volNu = { t: -Infinity, vol: false }
const spaarBron = async ($: EngineInterface): Promise<Bron> => {
  const bron = await leesBron($)
  if (bron !== 'abo') return bron
  const nu = await $.clock.now()
  if (nu - volNu.t > 60_000) {
    const lijst = await $.session.usage().then(u => u.rateLimits).catch(() => [])
    volNu = { t: nu, vol: lijst.some(l => (l.kind === 'five_hour' || l.kind === 'seven_day') && l.percentUsed >= 100) }
  }

  return volNu.vol ? 'api' : 'abo'
}
const kaartPad = async ($: EngineInterface) => `${await map($)}/LeanMap/kaartuit`
const leesKaartUit = async ($: EngineInterface) => {
  try {
    return (await $.fs.read(await kaartPad($))).trim() === '1'
  } catch {
    return false
  }
}
const leesBesteedUit = async ($: EngineInterface) => {
  try {
    const b = (await $.fs.read(`${await map($)}/LeanMap/uitbesteden`)).trim()

    if (!(await magHier($, 'uitbesteden'))) return ''

    return b === 'opus' ? 'opus' : b === 'sonnet' || b === '1' ? 'sonnet' : ''
  } catch {
    return ''
  }
}
const leesEenControle = async ($: EngineInterface) => {
  try {
    const c = (await $.fs.read(`${await map($)}/LeanMap/eencontrole`)).trim()
    return (c === '1' || c === 'auto') && (await magHier($, 'eencontrole')) ? c : ''
  } catch {
    return ''
  }
}
// De keten (keten.ts), bèta: alleen aan als LeanMap/keten een drempel bevat (zuinig, gewoon, altijd; 1 = gewoon) en de plugin zelf aan staat.
// Uit (''): geen instructie en geen gereedschap.
const leesKetenDrempel = async ($: EngineInterface) => ((await lees($)) ? '' : ketenDrempel(await $.fs.read(`${await map($)}/LeanMap/keten`).catch(() => '')))
const leesKeten = async ($: EngineInterface) => (await leesKetenDrempel($)) !== ''
// The tournament sentence (toernooi.ts): at the end of the main chat's system prompt while it thinks at level max.
// LeanMap/toernooizin holds "0" when the person put it off; anything else, or no file, is on.
const leesToernooi = async ($: EngineInterface) => zinGekozen(await $.fs.read(`${await map($)}/LeanMap/toernooizin`).catch(() => ''))
// The level the main chat's last request went out at: null before its first request in this process, '' without a level.
// The system prompt is made before a turn's requests, so a change of level counts from the next message.
let hoofdDenk: string | null = null
const zieDenk = ($: EngineInterface, effort: unknown) => {
  const d = isNiveau(effort) ? effort : ''
  if (d === hoofdDenk) return
  hoofdDenk = d
  // kept for the first message after a restart of this chat (denk-<chat>; GEEN_NIVEAU for a request without a level) and for the
  // first message of the next chat (laatstedenk): both messages are made before any request of their own
  void map($)
    .then(async m => {
      if (d) await $.fs.write(`${m}/LeanMap/laatstedenk`, d).catch(() => undefined)
      const chat = await chatId($)
      if (chat) await $.fs.write(`${m}/LeanMap/denk-${chat}`, d || GEEN_NIVEAU)
    })
    .catch(() => undefined)
}
const zinNu = async ($: EngineInterface): Promise<Zin> => {
  if ((await lees($)) || !(await leesToernooi($)) || !(await magHier($, 'toernooi'))) return { aan: false, denk: '', bron: 'uit' }
  const m = await map($)
  const n =
    hoofdDenk !== null
      ? { denk: hoofdDenk, bron: 'stap' as const }
      : await welkNiveau([
          ['env', () => $.env.get('CLAUDE_CODE_EFFORT_LEVEL')],
          ['chat', async () => $.fs.read(`${m}/LeanMap/denk-${await chatId($)}`)],
          ['vorige', () => $.fs.read(`${m}/LeanMap/laatstedenk`)],
          ['settings', () => $.settings.read({ key: 'effortLevel' })],
        ])

  return { aan: n.denk === 'max', ...n }
}
// One log line per change, not one per message: whether the plugin put the sentence in, at which level, where that level came
// from, and (stond: 1) whether the sections the engine gave already held the sentence. With "aan": 0 the sections go on as they
// came, so a sentence that stood there stays in the prompt: measured on 9 Dec 2026, when the log said off and on again while the
// cache showed that the prompt had not changed.
let zinGelogd = ''
const logZin = ($: EngineInterface, z: Zin, stond: boolean) => {
  const s = `${z.aan ? 1 : 0}|${z.denk}|${z.bron}|${stond ? 1 : 0}`
  if (s === zinGelogd) return
  zinGelogd = s
  void logRegel($, { k: 'zin', aan: z.aan ? 1 : 0, ...(z.denk ? { denk: logSoort(z.denk, 12) } : {}), bron: z.bron, ...(stond ? { stond: 1 } : {}) })
}
// The damage meter (schade.ts): how often the AI looked into what a shortening left out, and which part switched itself off.
let schade: SchadeBoek = leegSchade()
let schadeVuil = false
const schadePad = async ($: EngineInterface) => `${await map($)}/LeanMap/schade${await eigen($)}.json`
const leesSchade = async ($: EngineInterface): Promise<SchadeBoek> => {
  try {
    const j: unknown = JSON.parse(await $.fs.read(await schadePad($)))

    return isSchade(j) ? j : leegSchade()
  } catch {
    return leegSchade()
  }
}
const bewaarSchade = async ($: EngineInterface) => {
  if (!schadeVuil) return
  const erbij = schade
  schade = leegSchade()
  schadeVuil = false
  const pad = await schadePad($)
  const v = await versieVan($, pad)
  if (await schrijfAls($, pad, v, JSON.stringify(voegSchade(await leesSchade($), erbij)))) return
  schade = voegSchade(erbij, schade)
  schadeVuil = true
}
const telSchade = async ($: EngineInterface, onderdeel: string, n: number, terug: number) => {
  schade = boekSchade(schade, await vandaag($), onderdeel, n, terug)
  schadeVuil = true
}
let vanzelf: Vanzelf = leegVanzelf()
const vanzelfPad = async ($: EngineInterface) => `${await map($)}/LeanMap/vanzelf.json`
const laadVanzelf = async ($: EngineInterface) => {
  vanzelf = leesVanzelf(await $.fs.read(await vanzelfPad($)).catch(() => ''))

  return vanzelf
}
// the warning in the pane dismissed: the part stays off, only the line goes
const meldingWeg = async ($: EngineInterface, onderdeel: string) => {
  vanzelf = zetWeg(await laadVanzelf($), onderdeel)
  await $.fs.write(await vanzelfPad($), JSON.stringify(vanzelf))
}
const isVanzelfUit = async ($: EngineInterface, onderdeel: string) => !!(await laadVanzelf($).catch(() => vanzelf)).uit[onderdeel]
const weerAan = async ($: EngineInterface, onderdeel: string) => {
  const v = await laadVanzelf($)
  if (!v.uit[onderdeel]) return
  vanzelf = zetWeerAan(v, onderdeel, await vandaag($))
  await $.fs.write(await vanzelfPad($), JSON.stringify(vanzelf))
  if (onderdeel === 'kaart') await $.fs.write(await kaartPad($), '0')
}
// Looks at the week of each part that can go off; at most once per ten minutes, and never while the saver is off.
let vanzelfGekeken = -Infinity
const kijkVanzelf = async ($: EngineInterface) => {
  const nu = await $.clock.now()
  if (nu - vanzelfGekeken < 600_000 || (await lees($))) return
  vanzelfGekeken = nu
  const dag = await vandaag($)
  let v = await laadVanzelf($)
  for (const x of moetUit(voegSpaar(await toonSpaar($), spaar), voegSchade(await leesSchade($), schade), v, dag)) {
    v = zetUit(v, dag, x)
    await $.fs.write(await vanzelfPad($), JSON.stringify(v))
    if (x.onderdeel === 'kaart') await $.fs.write(await kaartPad($), '1')
    const zin = `tokensaver.ai: ${uitTekst(x.onderdeel, x)} ${tr('Weer aanzetten kan in /tokensaver instellingen.', 'You can turn it back on in /tokensaver settings.')}`
    $.ui.toast(zin)
    $.ui.log(zin)
  }
  vanzelf = v
  if (v.uit.warm) stopWarm()
}
// One sentence per seven days with what was counted (moment.ts); LeanMap/weekzin holds the day of the last one.
let weekGekeken = -Infinity
const weekMelding = async ($: EngineInterface) => {
  const nu = await $.clock.now()
  if (nu - weekGekeken < 3_600_000 || (await lees($))) return
  weekGekeken = nu
  const dag = await vandaag($)
  const pad = `${await map($)}/LeanMap/weekzin`
  const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaar), dag)
  if (!moetWeek((await $.fs.read(pad).catch(() => '')).trim(), sb.sinds, dag)) return
  await $.fs.write(pad, dag)
  const zin = weekZin(sb.week, await leesAbo($), schadeBeeld(voegSchade(await leesSchade($), schade), dag).week.kort) + modelZin(beeld(voegSamen(await leesBoek($), teller), dag))
  $.ui.toast(zin)
  $.ui.log(zin)
}
// Keeping the cache warm through a pause (warm.ts): LeanMap/warmhouden holds how many times per pause; each read is logged in LeanMap/warm.jsonl.
let laatste: Laatste | null = null
let eigen5 = false // trial cache5m: the plugin set 5m at this session's start (cache5.ts); not kept across a reload
let warmTimer: { cancel: () => void } | null = null
let warmGedaan = 0
let warmSinds: number | null = null // the last real request before the reads of this pause
let warmKost = 0 // what the reads of this pause cost
const leesWarm = async ($: EngineInterface) => {
  try {
    return (await magHier($, 'warmhouden')) && !(await isVanzelfUit($, 'warm')) ? leesMax(await $.fs.read(`${await map($)}/LeanMap/warmhouden`)) : 0
  } catch {
    return 0
  }
}
// Trial cache5m: with the plugin's 5m cache the reads per pause are WARM_MEEST whatever the setting (a 1h cache keeps the setting).
const warmMax = (n: number) => (n > 0 && eigen5 && !(laatste?.isUur ?? false) ? WARM_MEEST : n)
const leesCache5 = async ($: EngineInterface) => {
  try {
    return isAan(await $.fs.read(`${await map($)}/LeanMap/cache5m`))
  } catch {
    return false
  }
}
// Trial, off unless LeanMap/beeld holds 1 (Fable) or 2 (Fable and Opus): a text file as images (beeld.ts, beeld.py).
// Optional, off unless LeanMap/beeldmeer holds 1, and only with the paid part 'beeld' on: more as images where a misread is more
// likely or was not measured (long output and the summary on Opus, a long WebFetch answer by a file; the summary on Fable too).
let beeldMeerNu = false
const leesBeeldMeer = async ($: EngineInterface) => (await $.fs.read(`${await map($)}/LeanMap/beeldmeer`).catch(() => '')).trim() === '1'
const leesBeeldKeuze = async ($: EngineInterface) => beeldKeuze(await $.fs.read(`${await map($)}/LeanMap/beeld`).catch(() => ''))
// The user's own rules (LeanMap/tabel.json, '' when missing) and the program (TOKENSAVER_PROGRAMMA), read at each session start and prompt: tabel.ts uses them.
const leesTabel = async ($: EngineInterface) => {
  const tekst = await $.fs.read(`${await map($)}/LeanMap/tabel.json`).catch(() => '')
  zetLagen(tekst, (await $.env.get('TOKENSAVER_PROGRAMMA').catch(() => undefined)) ?? undefined)
}
// The program, the main chat's model (as the panel knows it) and the own rules' text: what the Geavanceerd card of the settings tab shows and writes for.
const tabelPaneel = async ($: EngineInterface) => {
  await zorgModel($).catch(() => undefined)
  return {
    prog: programma((await $.env.get('TOKENSAVER_PROGRAMMA').catch(() => undefined)) ?? undefined),
    model: hoofdModelNu,
    tekst: await $.fs.read(`${await map($)}/LeanMap/tabel.json`).catch(() => ''),
  }
}
const leesBeeld = async ($: EngineInterface) => {
  try {
    beeldKeuzeNu = await leesBeeldKeuze($)
    beeldMeerNu = await leesBeeldMeer($)
    return beeldKeuzeNu !== '' && (await magHier($, 'beeld'))
  } catch (x) {
    meldVeilig($, 'fout', 'beeld', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
    return false
  }
}
// The beeld script runs under the first Python that has Pillow: python, python3 (Mac, Linux) or py -3 (Windows). Looked for once
// (the promise is kept) and again at each session start; null when none works, then the tool is not offered and the keten refusal
// says what is missing.
let pythonVinden: Promise<string[] | null> | null = null
const pythonMetPIL = ($: EngineInterface) => {
  pythonVinden ??= (async () => {
    for (const kandidaat of [['python'], ['python3'], ['py', '-3']]) {
      const r = await $.process.run([...kandidaat, '-c', 'import PIL'], { timeoutMs: 10_000 }).catch(() => null)
      if (r?.exitCode === 0) return kandidaat
    }
    return null
  })()
  return pythonVinden
}
const stopWarm = () => {
  warmTimer?.cancel()
  warmTimer = null
}
// Compacting just before a long pause (pauze.ts): LeanMap/pauzesamen holds 1 for the trial. At most one per pause, and never while
// keeping warm still has a read to make; its gain is counted at the first real request after it (pauzeWacht).
let pauzeTimer: { cancel: () => void } | null = null
let pauzeGedaan = false // this pause had its compaction; a real request starts a new pause
let pauzeWacht: Wacht | null = null
const leesPauze = async ($: EngineInterface) => {
  try {
    return (await magHier($, 'warmhouden')) && leesPauzeSamen(await $.fs.read(`${await map($)}/LeanMap/pauzesamen`).catch(() => ''))
  } catch {
    return false
  }
}
const leesPauzeStand = async ($: EngineInterface) => leesPauzeSamen(await $.fs.read(`${await map($)}/LeanMap/pauzesamen`).catch(() => ''))
const stopPauze = () => {
  pauzeTimer?.cancel()
  pauzeTimer = null
}
const warmNogIn = async ($: EngineInterface) => warmMax(await leesWarm($)) > warmGedaan
// The timer goes off where the next keep-warm read would have gone out (five minutes before the hour is over).
const planPauze = async ($: EngineInterface) => {
  stopPauze()
  if (!laatste || duur(laatste, eigen5) === null || bezig || pauzeGedaan || (await lees($)) || !(await leesPauze($)) || (await warmNogIn($))) return
  const nu = await $.clock.now()
  pauzeTimer = $.clock.after(Math.max(1000, wachtMs(laatste, nu, eigen5)), () => void pauze($).catch(() => undefined))
}
const pauze = async ($: EngineInterface) => {
  pauzeTimer = null
  const l = laatste
  const nu = await $.clock.now()
  const aan = !(await lees($)) && (await leesPauze($))
  const niet = waaromPauze(l, nu, { aan, bezig, warmNog: await warmNogIn($), gedaan: pauzeGedaan, eigen5, gelezen: warmGedaan })
  if (niet !== '') {
    if (niet !== 'uit') await logRegel($, { k: 'pauze', niet })

    return
  }
  if (!l) return
  pauzeGedaan = true // one per pause, whatever comes of it
  let r: { skip?: string; tokensBefore?: number; tokensAfter?: number; usage?: Parameters<typeof compactKost>[1] } | null = null
  try {
    // our own session.compact hook hears this call too (trigger 'plugin'): it logs the compaction, and books no window gain for it
    r = await $.session.compact()
  } catch (x) {
    await logRegel($, { k: 'pauze', niet: 'fout', regel: String((x as Error)?.message ?? '').slice(0, 120) })

    return
  }
  if (r === null) return
  const u = uitslagPauze(r, l.ctx)
  if (!u.ok) {
    await logRegel($, { k: 'pauze', niet: u.niet })

    return
  }
  const kost = r.usage ? compactKost('', r.usage) : null
  const d = duur(l, eigen5) ?? TTL_MS
  const gain = u.na !== null ? winstWaarde(l.model, u.voor, u.na, d) : 0
  pauzeWacht = gain > 0 ? { at: l.at, usd: gain, d } : null
  // the chat is a summary now: keeping warm reads it no more, and the reads' saving is not counted on it
  laatste = null
  warmSinds = null
  warmKost = 0
  stopWarm()
  try {
    spaar = boekSpaar(spaar, await vandaag($), 'pauze', await spaarBron($), kost === null ? 0 : -kost, 0)
    spaarVuil = true
    await bewaarSpaar($)
  } catch {
    // the day book never stands in the way of the chat
  }
  $.ui.toast(tr('tokensaver.ai: het gesprek is samengevat, zodat het opnieuw schrijven na de pauze klein blijft.', 'tokensaver.ai: the chat was summarised to save the re-write after the pause.'))
  await logRegel($, { k: 'pauze', voor: u.voor, na: u.na, usd: kost === null ? null : r6(kost), winst: r6(gain) })
}
// Why a pause gets no read, in the log book, so that a pause that went cold anyway can be explained: a state (no request yet, no
// hour, too small) once per process, an event (late: the computer slept; a turn ran; the most reads done) each time.
const warmNietGehad = new Set<string>()
const warmNiet = async ($: EngineInterface, r: WarmNiet | 'bezig', nu: number) => {
  if (r === '' || r === 'uit') return
  if (r === 'geen-verzoek' || r === 'geen-uur' || r === 'klein') {
    if (warmNietGehad.has(r)) return
    warmNietGehad.add(r)
  }
  await logRegel($, { k: 'warmniet', r, stil: laatste ? Math.round((nu - (warmSinds ?? laatste.at)) / 60000) : -1, keer: warmGedaan })
}
const planWarm = async ($: EngineInterface) => {
  stopWarm()
  if (await lees($)) return
  const max = warmMax(await leesWarm($))
  if (max <= 0) return
  const nu = await $.clock.now()
  const ms = laatste ? wachtMs(laatste, nu, eigen5) : 0
  // what will stand in the way when the read is due: five minutes before the hour is over, or now when that has passed
  const niet = waaromNiet(laatste, nu + Math.max(0, ms), warmGedaan, max, eigen5)
  if (niet !== '') await warmNiet($, niet, nu)
  else warmTimer = $.clock.after(Math.max(1000, ms), () => void warm($).catch(() => undefined))
}
const warm = async ($: EngineInterface) => {
  warmTimer = null
  const l = laatste
  const nu = await $.clock.now()
  if (bezig) return warmNiet($, 'bezig', nu)
  if (await lees($)) return
  const max = warmMax(await leesWarm($))
  if (!magWarm(l, nu, warmGedaan, max, eigen5)) return warmNiet($, waaromNiet(l, nu, warmGedaan, max, eigen5), nu)
  const vijf = eigen5 && !l.isUur // the plugin's 5m cache: its reads are logged, not booked
  // no effort named and no tools: nothing moves ahead of the prompt, so the chat is read from the cache as it stands
  const r = await $.model.fork({ prompt: 'A keep-alive from a plugin, not from the user: reply with only the word ok, at once, without thinking it over.' })
  const u = r.isAnswered ? r.usage : null
  const gelezen = u?.cache_read_input_tokens ?? 0
  const geschreven = u?.cache_creation_input_tokens ?? 0
  const isGelukt = gelezen > 0.5 * l.ctx && geschreven < 0.2 * l.ctx
  warmGedaan = isGelukt ? warmGedaan + 1 : 99 // read too little or wrote the chat: not again in this pause
  await logRegel($, { k: 'warm', m: logSoort(l.model), ...tokensVan(u), usd: u ? r6(forkKost(l.model, u)) : 0, gelukt: isGelukt ? 1 : 0, duur: vijf ? '5m' : '1h' })
  const regel = { t: new Date(nu).toISOString(), chat: await chatId($).catch(() => ''), ctx: l.ctx, model: l.model, gelezen, geschreven, uit: u?.output_tokens ?? 0, usdLezen: leesKost(l), isGelukt, keer: warmGedaan }
  const pad = `${await map($)}/LeanMap/warm.jsonl`
  await $.fs.write(pad, `${await $.fs.read(pad).catch(() => '')}${JSON.stringify(regel)}\n`).catch(() => undefined)
  // what the read itself cost goes into the day book as a loss; what it saved is booked when the next request shows it
  try {
    if (!vijf) {
      warmKost += u ? forkKost(l.model, u) : 0
      spaar = boekSpaar(spaar, await vandaag($), 'warm', await spaarBron($), u ? -forkKost(l.model, u) : 0, 0)
      spaarVuil = true
      await bewaarSpaar($)
    }
  } catch {
    // the day book never stands in the way
  }
  if (!isGelukt || bezig) return
  if (warmSinds === null) warmSinds = l.at
  laatste = { ...l, at: nu }
  await planWarm($)
  await planPauze($)
}
// What was really saved, per day and per part: LeanMap/bespaard.json, one file for all chats. Each part's counter is followed apart,
// with the same sum the cash book makes of all of them together.
let delen: Record<string, Deel> | null = null
let spaar: SpaarBoek = leegSpaar()
let spaarVuil = false
const tellers = async ($: EngineInterface) => {
  const m = await map($)
  const c = await chatId($)
  const uit: Record<string, { in: number; uit: number }> = {}
  for (const [naam, pad] of TELLERS) uit[naam] = await winst($, `${m}/${pad}-${c}.json`)

  return uit
}
// A chat seen for the first time starts at its counters now: only what is saved from here on is booked.
// After a restart of the plugin the chat goes on where it was (LeanMap/delen-<chat>.json): before 6 Dec 2026 it began again at nought,
// and what was already left out of the chat stopped counting in the day book while the chat's own total went on counting it.
const delenPad = async ($: EngineInterface) => `${await map($)}/LeanMap/delen-${await chatId($)}.json`
const beginDelen = async ($: EngineInterface) => {
  if (delen) return delen
  const t = await tellers($)
  let oud: Record<string, unknown> = {}
  try {
    const j: unknown = JSON.parse(await $.fs.read(await delenPad($)))
    if (j && typeof j === 'object' && !Array.isArray(j)) oud = j as Record<string, unknown>
  } catch {
    // first time in this chat
  }
  delen = Object.fromEntries(Object.entries(t).map(([n, w]) => {
    const d = oud[n]

    return [n, isDeel(d) ? d : leegDeel(w.in, w.uit)]
  }))

  return delen
}
const spaarPad = async ($: EngineInterface) => `${await map($)}/LeanMap/bespaard${await eigen($)}.json`
// null: the book is there but could not be read whole (another chat was writing it). Then nothing is written: on 6 Dec 2026 such a read
// came back empty and the whole book was written over with one booking. A book that is not there counts as new; one that is busy three times running too.
let spaarMis = 0
let spaarLaatst: SpaarBoek = leegSpaar()
// to show: the last book read whole, so a read during another chat's write does not show nought
const toonSpaar = async ($: EngineInterface) => (await leesSpaar($)) ?? spaarLaatst
const leesSpaar = async ($: EngineInterface): Promise<SpaarBoek | null> => {
  let t: string
  try {
    t = await $.fs.read(await spaarPad($))
  } catch (e) {
    return !/EBUSY|EPERM|EACCES|EAGAIN|locked|in use/i.test(String(e)) || ++spaarMis >= 3 ? leegSpaar() : null // busy: another chat has it open
  }
  spaarMis = 0
  try {
    const j: unknown = JSON.parse(t)

    const b = schoonSpaar(j)
    if (!b) return null
    spaarLaatst = b

    return b
  } catch {
    return null
  }
}
// The savings books of the other accounts on this computer (bespaard.json and bespaard-<account>.json, without this account's own),
// for the one table that compares with the per-request look-back, which is over all accounts too. Never for the credit share.
// The names are kept for two minutes: LeanMap can hold tens of thousands of files, and listing it on every draw of the pane made
// every click take over a second. A new session reads them afresh.
let anderenNamen: { t: number; m: string; namen: string[] } | null = null
const ANDEREN_HOUD_MS = 120_000
// The books themselves are kept too, and refreshed in the background: a click on the pane never waits for the listing of LeanMap,
// which took 2 to 2.5 s every two minutes (log book k:'paneel', step 'anderen'). The first draw of a session may miss them; the
// refresh redraws the pane when it is done.
let anderenBoeken: { m: string; boeken: SpaarBoek[] } | null = null
let anderenBezig: Promise<void> | null = null
const haalSpaarAnderen = async ($: EngineInterface): Promise<SpaarBoek[]> => {
  const m = `${await map($)}/LeanMap`
  const zelf = (await spaarPad($)).split('/').pop()
  const nu = await $.clock.now().catch(() => 0)
  if (!anderenNamen || anderenNamen.m !== m || nu - anderenNamen.t > ANDEREN_HOUD_MS || nu < anderenNamen.t) {
    anderenNamen = { t: nu, m, namen: (await $.fs.list(m).catch(() => [])).filter(x => x.kind === 'file' && /^bespaard(-a?[0-9a-f]{16})?\.json$/.test(x.name)).map(x => x.name) }
  }
  const namen = anderenNamen.namen.filter(n => n !== zelf).map(name => ({ name }))
  const uit: SpaarBoek[] = []
  for (const x of namen) {
    try {
      const b = schoonSpaar(JSON.parse(await $.fs.read(`${m}/${x.name}`)) as unknown)
      if (b) uit.push(b)
    } catch {
      // unreadable or busy: left out, the table then holds less, never more
    }
  }
  anderenBoeken = { m, boeken: uit }

  return uit
}
const leesSpaarAnderen = async ($: EngineInterface, wacht = false): Promise<SpaarBoek[]> => {
  const m = `${await map($)}/LeanMap`
  const nu = await $.clock.now().catch(() => 0)
  const vers = !!anderenNamen && anderenNamen.m === m && nu - anderenNamen.t <= ANDEREN_HOUD_MS && nu >= anderenNamen.t
  // the first read of a session (or after the folder changed) is waited on, so the first draw is right; after that only the refresh waits
  if (wacht || !anderenBoeken || anderenBoeken.m !== m) return anderenBezig ? anderenBezig.then(() => anderenBoeken?.boeken ?? []) : haalSpaarAnderen($)
  if (!vers && !anderenBezig) {
    anderenBezig = haalSpaarAnderen($)
      .then(async () => {
        await update($, paneel, q => ({ ...q, tik: q.tik + 1 })).catch(() => undefined)
      })
      .catch(() => undefined)
      .finally(() => {
        anderenBezig = null
      })
  }

  return anderenBoeken && anderenBoeken.m === m ? anderenBoeken.boeken : []
}
const bewaarSpaar = async ($: EngineInterface) => {
  if (!spaarVuil) return
  const erbij = spaar
  spaar = leegSpaar()
  spaarVuil = false
  const pad = await spaarPad($)
  const v = await versieVan($, pad)
  const oud = await leesSpaar($)
  // not read whole, or written by another chat since the read: the booking stays here and goes with the next write
  if (!oud || !(await schrijfAls($, pad, v, JSON.stringify(voegSpaar(oud, erbij))))) {
    spaar = voegSpaar(erbij, spaar)
    spaarVuil = true

    return
  }
  await boekTegoed($, erbij).catch(() => undefined)
  await bijlaadZoNodig($).catch(() => undefined)
}
// Terminal chats wrote their counters to the plain LeanMap folder before the Store app's copy was used. Those counters are added once into
// the package copy, by voegOudeMapSamen below. Nothing in the plain folder is changed.
let samenKlaar = false
// After a read that failed: is the file not there (true), or there but busy or broken (false)? Asked with stat, as map does: its
// answer for a missing path is documented (` failed: ENOENT` last); what a failed read says is not. A stat that fails otherwise: not missing.
const isWeg = ($: EngineInterface, pad: string) =>
  $.fs.stat(pad).then(
    () => false,
    no => /ENOENT$/.test(String((no as Error)?.message ?? '')),
  )
const leesBoekTekst = <B,>(t: string, geldig: (o: unknown) => B | null): B | null => {
  try {
    return geldig(JSON.parse(t))
  } catch {
    return null
  }
}
// One source file, merged into its target once. The marker file in the package folder is the guard. Its states: missing (never tried),
// 'opnieuw' (source or target could not be read whole: try again), 'bezig <ms>-<random>' (a chat claimed it and has not written the
// target yet), 'schrijft' (the target is being written), 'klaar'. The claim is a versioned write: of two chats starting together one
// alone gets it (a plain write and reading it back let both through). A 'bezig' older than ten minutes is of a chat that stopped before
// it wrote anything, and is taken over; a 'schrijft' that stays is never tried again, because the sum may already be in the target.
// Returns true when the source is done.
const BEZIG_OUD = 10 * 60_000
const samenEen = async <B,>(
  $: EngineInterface,
  p: { wat: 'bespaard' | 'schade' | 'verbruik'; bron: string; doel: string; merk: string; geldig: (o: unknown) => B | null; leeg: () => B; voeg: (a: B, b: B) => B },
): Promise<boolean> => {
  const mv = await versieVan($, p.merk)
  if (mv === null) return false
  const nu = mv === 0 ? '' : await $.fs.read(p.merk).catch(() => null)
  if (nu === null) return false
  if (nu === 'klaar') return true
  const sinds = /^bezig (\d+)-/.exec(nu)
  const isOud = sinds !== null && (await $.clock.now()) - Number(sinds[1]) > BEZIG_OUD
  if (mv !== 0 && nu !== 'opnieuw' && !isOud) return false
  const claim = await $.fs.write(p.merk, `bezig ${await $.clock.now()}-${Math.random()}`, { ifVersion: mv })
  if (!claim.isSet) return false
  const nieuw = async (uit: 'opnieuw' | 'geen' | 'klaar') => {
    await $.fs.write(p.merk, uit === 'geen' ? 'klaar' : uit)
    await logRegel($, { k: 'samen', wat: p.wat, uit })

    return uit !== 'opnieuw'
  }
  let bron: string
  try {
    bron = await $.fs.read(p.bron)
  } catch {
    return nieuw((await isWeg($, p.bron)) ? 'geen' : 'opnieuw')
  }
  const erbij = leesBoekTekst(bron, p.geldig)
  if (!erbij) return nieuw('opnieuw')
  // the target as it stands now; it is written only if it still stands so, or a booking another chat made meanwhile would be written over
  const dv = await versieVan($, p.doel)
  if (dv === null) return nieuw('opnieuw')
  const oud = dv === 0 ? p.leeg() : leesBoekTekst(await $.fs.read(p.doel).catch(() => ''), p.geldig)
  if (!oud) return nieuw('opnieuw')
  await $.fs.write(p.merk, 'schrijft')
  const w = await $.fs.write(p.doel, JSON.stringify(p.voeg(oud, erbij)), { ifVersion: dv })

  return nieuw(w.isSet ? 'klaar' : 'opnieuw')
}
// Runs at most once per process, once every source is done. Any error is swallowed: the next start tries again, the markers keep it from counting twice.
const voegOudeMapSamen = async ($: EngineInterface): Promise<void> => {
  if (samenKlaar) return
  try {
    const lokaal = await $.env.get('LOCALAPPDATA')
    if (!lokaal || (await map($)) !== pakketVan(lokaal)) return
    const pak = `${pakketVan(lokaal)}/LeanMap`
    const plat = `${lokaal}/LeanMap`
    // Windows shows the package's own files under the plain path too when this process runs inside the Store app. Then both folders are one
    // copy and a merge would count every counter twice: write a fresh value to the package, read it back under the plain path, and stop when it matches.
    // The probe has a name of its own (another chat starting now would write over a shared one) and is taken away again. A read that
    // failed for another reason than "not there" says nothing: then nothing is merged and the next start asks again.
    const proef = `${await $.clock.now()}-${Math.random()}`
    const naam = `samen-proef-${proef}`
    await $.fs.write(`${pak}/${naam}`, proef)
    const terug = await $.fs.read(`${plat}/${naam}`).catch(async () => ((await isWeg($, `${plat}/${naam}`)) ? '' : null))
    await $.fs.remove(`${pak}/${naam}`).catch(() => undefined)
    if (terug === null) return
    if (terug === proef) {
      samenKlaar = true

      return
    }
    // The plain folder's per-account files: the suffix the plain folder gives this account, from the plain eigenaar (read only, never written).
    // Busy is not known to be this account's, so nothing is merged then.
    const id = await accountId($)
    let bronAchter = ''
    if (id) {
      const wie = await $.fs.read(`${plat}/eigenaar`).then(
        t => t.trim(),
        async () => ((await isWeg($, `${plat}/eigenaar`)) ? '' : null),
      )
      if (wie === null) return
      if (/^[0-9a-f]{16}$/.test(wie) && wie !== id) bronAchter = `-a${id}`
    }
    // The package's own suffix, as eigen gives it. When eigenaar is busy, eigen leaves eigenNu unset: no marker is written, and the next start tries again.
    const doelAchter = await eigen($)
    if (eigenNu === undefined) return
    // the marker is named after the source's account: '' (the file without suffix) is 'geen'
    const merk = bronAchter ? bronAchter.slice(2) : 'geen'
    const alles = [
      await samenEen($, {
        wat: 'bespaard',
        bron: `${plat}/bespaard${bronAchter}.json`,
        doel: `${pak}/bespaard${doelAchter}.json`,
        merk: `${pak}/samen-bespaard-${merk}`,
        geldig: schoonSpaar,
        leeg: leegSpaar,
        voeg: voegSpaar,
      }).catch(() => false),
      await samenEen($, {
        wat: 'schade',
        bron: `${plat}/schade${bronAchter}.json`,
        doel: `${pak}/schade${doelAchter}.json`,
        merk: `${pak}/samen-schade-${merk}`,
        geldig: o => (isSchade(o) ? o : null),
        leeg: leegSchade,
        voeg: voegSchade,
      }).catch(() => false),
      await samenEen($, {
        wat: 'verbruik',
        bron: `${plat}/verbruik${bronAchter}.json`,
        doel: `${pak}/verbruik${doelAchter}.json`,
        merk: `${pak}/samen-verbruik${merk === 'geen' ? '' : `-${merk}`}`,
        geldig: o => (isBoek(o) ? o : null),
        leeg: leegBoek,
        voeg: voegSamen,
      }).catch(() => false),
    ]
    if (alles.every(Boolean)) samenKlaar = true
  } catch {
    // never reaches the chat: the next start tries again
  }
}
// The subscription: its price and how many dollars of API value make one percent of the weekly limit (LeanMap/abo.json, per account as the limit is).
const aboPad = async ($: EngineInterface) => `${await map($)}/LeanMap/abo${await eigen($)}.json`
const leesAbo = async ($: EngineInterface): Promise<Abo> => {
  await leesBron($).catch(() => '')
  let a = leegAbo()
  try {
    const j: unknown = JSON.parse(await $.fs.read(await aboPad($)))
    const h = herstelAbo(j)
    if (isAbo(h)) a = h
  } catch {
    // first time
  }

  // the price of the plan of now, not the one kept from before (someone who went from Pro to Max); an assumed price is never kept here
  const prijs = standaardPrijs(planNu)

  return a.isEigenPrijs || prijs === 0 ? a : { ...a, prijsMaand: prijs }
}
const ijkAbo = async ($: EngineInterface) => {
  if ((await leesBron($)) !== 'abo') return
  const l = (await $.session.usage()).rateLimits.find(x => x.kind === 'seven_day')
  if (!l) return
  let usd = 0
  for (const r of Object.values(voegSamen(await leesBoek($), teller).dag)) for (const [k, p] of Object.entries(r)) if (k.endsWith('|abo')) usd += p.usd
  const a = await leesAbo($)
  const n = ijk(a, l.resetsAt ?? '', l.percentUsed, usd)
  if (JSON.stringify(n) !== JSON.stringify(a)) await $.fs.write(await aboPad($), JSON.stringify(n))
}
// The look-back report (rapport.ts): a script reads the person's own chat logs of the last seven days; it can take half a minute.
const terugPad = async ($: EngineInterface) => `${await map($)}/LeanMap/terugkijk${await eigen($)}.json`
const leesTerug = async ($: EngineInterface) => leesTerugkijk(await $.fs.read(await terugPad($)).catch(() => ''))
let terugBezig = false
const rekenTerug = async ($: EngineInterface) => {
  if (terugBezig) return null
  terugBezig = true
  try {
    // Without Node.js the module counts the same (terugkijk.ts); with node the script does it outside the plugin's own process.
    if (await read($, nodeAtoom)) await terugkijk($, { days: 7, projecten: `${await huisVan($)}/.claude/projects`, uit: await terugPad($) })
    else await $.process.run(['node', `${$.plugin.root}/hooks/terugkijk.mjs`, '7', '--uit', await terugPad($)], { timeoutMs: 300_000 })

    return await leesTerug($)
  } catch {
    return null
  } finally {
    terugBezig = false
  }
}
// What one request cost before the plugin and since (perverzoek.mjs over the person's own chat logs, at most once an hour, in the background).
// Information only: never added to the savings and never part of the share taken off the credit.
const perVerzoekPad = async ($: EngineInterface) => `${await map($)}/LeanMap/perverzoek${await eigen($)}.json`
const leesPV = async ($: EngineInterface) => leesPerVerzoek(await $.fs.read(await perVerzoekPad($)).catch(() => ''))
// Reading files as images (beeld), counted since the start: how often, and the image tokens against the same text as tokens (calculated).
const leesBeeldTel = async ($: EngineInterface) => {
  try {
    const o = JSON.parse(await $.fs.read(`${await map($)}/LeanMap/beeld-tel${await eigen($)}.json`)) as { n?: unknown; inG?: unknown; inZ?: unknown }
    const [n, inG, inZ] = [o.n, o.inG, o.inZ]

    return typeof n === 'number' && typeof inG === 'number' && typeof inZ === 'number' && [n, inG, inZ].every(x => Number.isFinite(x) && x >= 0) && n > 0 ? { n, inG, inZ } : null
  } catch {
    return null
  }
}
let pvBezig = false
const perVerzoekBij = async ($: EngineInterface) => {
  if (pvBezig) return
  const sinds = spaarBeeld(await toonSpaar($), '9999-12-31').sinds
  if (!moetPerVerzoek(await leesPV($), await $.clock.now(), sinds)) return
  pvBezig = true
  try {
    // Without Node.js the module counts the same (perverzoek-meting.ts).
    if (await read($, nodeAtoom)) await perVerzoek($, { sinds, projecten: `${await huisVan($)}/.claude/projects`, uit: await perVerzoekPad($) })
    else await $.process.run(['node', `${$.plugin.root}/hooks/perverzoek.mjs`, '--sinds', sinds, '--uit', await perVerzoekPad($)], { timeoutMs: 600_000 })
  } finally {
    pvBezig = false
  }
}
// A newer version on the website: looked up at the start of a chat and of a turn, at most once an hour. The plugin then installs it
// itself with Claude Code's own plugin update (one try per version per day) and tells each open chat once how to load it: a running
// chat keeps the version it started with until /reload-plugins or a restart. When installing fails, the old toast with the button stays.
const versiePad = async ($: EngineInterface) => `${await map($)}/LeanMap/versie.json`
const eigenVersie = async ($: EngineInterface) => {
  try {
    const v = (JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)) as { version?: unknown }).version

    return typeof v === 'string' ? v : ''
  } catch {
    return ''
  }
}
let versieBezig = false
let herlaadGemeld = ''
const kijkVersie = async ($: EngineInterface) => {
  if (versieBezig) return
  versieBezig = true
  try {
    const nu = await $.clock.now()
    const dag = dagVan(nu)
    const ruw = await $.fs.read(await versiePad($)).catch(() => '')
    const st = leesStand(ruw)
    let meer: { t?: unknown; gezet?: unknown; poging?: unknown } = {}
    try {
      meer = JSON.parse(ruw) as typeof meer
    } catch {
      // no file yet
    }
    let t = typeof meer.t === 'number' ? meer.t : 0
    let gezet = typeof meer.gezet === 'string' ? meer.gezet : ''
    let poging = typeof meer.poging === 'string' ? meer.poging : ''
    let nieuwste = st.nieuwste
    let isGelezen = false // a failed look-up is tried again at the next start
    if (st.dag !== dag || nu - t >= 3_600_000) {
      const r = await $.http.fetch(VERSIE, { timeoutMs: 10_000 }).catch(() => null)
      const v = r?.ok ? leesNieuwste(r.text) : ''
      if (v) [nieuwste, isGelezen, t] = [v, true, nu]
    }
    const tekst = versieTekst(await eigenVersie($), nieuwste)
    let isGeprobeerd = false
    if (tekst !== null && gezet !== nieuwste && poging !== `${nieuwste}|${dag}`) {
      isGeprobeerd = true
      poging = `${nieuwste}|${dag}`
      const cl = (await $.env.get('CLAUDE_CODE_EXECPATH')) || 'claude'
      const een = await $.process.run([cl, 'plugin', 'marketplace', 'update', 'tokensaver-ai'], { timeoutMs: 120_000 }).catch(() => null)
      const twee = een?.exitCode === 0 ? await $.process.run([cl, 'plugin', 'update', 'tokensaver-ai@tokensaver-ai'], { timeoutMs: 120_000 }).catch(() => null) : null
      if (twee?.exitCode === 0) gezet = nieuwste
    }
    const isGezet = tekst !== null && gezet === nieuwste
    const melden = tekst !== null && !isGezet && st.gemeld !== nieuwste
    if (isGezet && herlaadGemeld !== nieuwste) {
      herlaadGemeld = nieuwste
      $.ui.toast(
        `tokensaver.ai: ${tr(`versie ${nieuwste} is geïnstalleerd. Typ /reload-plugins om hem in deze chat te laden (of start de chat opnieuw).`, `version ${nieuwste} is installed. Type /reload-plugins to load it in this chat (or restart the chat).`)}`,
      )
    }
    if (melden) $.ui.toast(`tokensaver.ai: ${tekst} ${tr('Bijwerken: knop in /tokensaver instellingen.', 'To update: button in /tokensaver settings.')}`)
    if (isGelezen || melden || isGeprobeerd) await $.fs.write(await versiePad($), JSON.stringify({ dag: isGelezen ? dag : st.dag, nieuwste, gemeld: melden ? nieuwste : st.gemeld, t, gezet, poging }))
  } finally {
    versieBezig = false
  }
}
// The very first start on this computer (no cash book and no report yet): the report is made once, in the background, and shown in one line.
const eersteStart = async ($: EngineInterface) => {
  if ((await leesTotaal($)) !== null || (await $.fs.read(await terugPad($)).then(() => true, () => false))) return
  const t = await rekenTerug($)
  if (!t || t.chats === 0) return
  const zin = `tokensaver.ai: ${terugKop(t)} ${tr('(berekend). Meer in /tokensaver instellingen.', '(calculated). More in /tokensaver settings.')}`
  $.ui.toast(zin)
  $.ui.log(zin)
}
// Every limit window the server reports is kept (LeanMap/limieten.json), also the ones the plugin has no name for.
const limietPad = async ($: EngineInterface) => `${await map($)}/LeanMap/limieten.json`
const bewaarLimieten = async ($: EngineInterface) => {
  const lijst = (await $.session.usage()).rateLimits
  if (!lijst.length) return
  const was = await $.fs.read(await limietPad($)).catch(() => '')
  const nu = JSON.stringify(boekLimieten(leesLimieten(was), lijst, new Date(await $.clock.now()).toISOString()))
  if (nu !== was) await $.fs.write(await limietPad($), nu)
}
const PANEEL = 'tokensaver-instellingen'
const LEEGPANEEL: Paneel = { tik: 0, tab: 'overzicht', bezig: false, advies: null, melding: '' }
// the chats picked on the share tab (ids of the first 8 characters); kept while the process runs, nothing written
const deelKeuze = new Set<string>()
// The chat list of the tab, kept between clicks (see the tab), and whether all of it is shown.
let deelLijst: { t: number; chats: Deelchat[]; accs: string[] } | null = null
let deelMeer = false
// the search in the chat list (Share chats): a piece of the name, '' for none; it filters the chats already read (up to ANDER_AANTAL of the other account)
let deelZoek = ''
// the take-over of one chat of the other account: its follow-up question (where to continue), then the choice of a chat of this account
let deelNeem: { chat: Deelchat; stap: 'vraag' | 'samen' } | null = null
// the tick "Let the chats work together from then on": when on, the request put ready carries a link marker to the other chat
let deelKoppel = false
// the marker: the id of the other chat, and its title (optional, at most 80 characters, no ] or newline)
const KOPPEL_MERK = /\[tokensaver-link:([\w-]{1,40})(?:\|([^\]\r\n]{1,80}))?\]/
// LeanMap/koppels.json: the linked pairs of chats (a, b), with the file paths and the sizes last seen by each side
const koppelPad = async ($: EngineInterface) => `${await map($)}/LeanMap/koppels.json`
const groote = async ($: EngineInterface, pad: string) => (await $.fs.stat(pad).then(s => (s as { size?: number }).size ?? 0, () => -1))
// the file of a chat, looked up in the chat folders; '' when it is not there
const chatPad = async ($: EngineInterface, id: string): Promise<string> => {
  const huis = await huisVan($)
  const cfg = (await $.env.get('CLAUDE_CONFIG_DIR')) ?? ''
  for (const m of chatMappen(cfg, huis)) {
    for (const d of (await $.fs.list(m).catch(() => [])) as { name: string; kind: string }[]) {
      if (d.kind !== 'dir') continue
      const pad = `${m}/${d.name}/${id}.jsonl`
      if ((await groote($, pad)) >= 0) return pad
    }
  }
  return ''
}
type Koppel = { a: string; b: string; pa: string; pb: string; seenA: number; seenB: number; t?: string }
// The link of the share tab (deel-koppel). A request with the marker saves the pair; then, at each prompt, a linked chat that grew
// since last seen adds one line of context. Never fails the prompt.
const koppelIn = async <E extends { text: string; context?: string[] }>($: EngineInterface, e: E): Promise<E> => {
  try {
    const me = (await $.session.id().catch(() => '')).replace(/[^\w-]/g, '').slice(0, 40)
    if (!me) return e
    const pad = await koppelPad($)
    const raw = await $.fs.read(pad).catch(() => '')
    let pairs: Koppel[] = []
    try {
      pairs = ((JSON.parse(raw || '{}') as { pairs?: Koppel[] }).pairs ?? []).slice(-20)
    } catch {
      pairs = []
    }
    let veranderd = false
    const merk = KOPPEL_MERK.exec(e.text ?? '')
    if (merk && merk[1] !== me && !pairs.some(p => (p.a === me && p.b === merk[1]) || (p.a === merk[1] && p.b === me))) {
      const b = merk[1]!
      const pa = await chatPad($, me)
      const pb = await chatPad($, b)
      pairs.push({ a: me, b, pa, pb, seenA: Math.max(0, await groote($, pb)), seenB: Math.max(0, await groote($, pa)), t: merk[2] })
      pairs = pairs.slice(-20)
      veranderd = true
    }
    const regels: string[] = []
    for (const p of pairs) {
      if (p.a !== me && p.b !== me) continue
      const ik = p.a === me
      const partner = ik ? p.b : p.a
      let partnerPad = ik ? p.pb : p.pa
      if (!partnerPad) {
        // a new chat may not have its file yet at the first prompt: look it up again later
        partnerPad = await chatPad($, partner)
        if (!partnerPad) continue
        if (ik) p.pb = partnerPad
        else p.pa = partnerPad
        veranderd = true
      }
      const nu = await groote($, partnerPad)
      const gezien = ik ? p.seenA : p.seenB
      if (nu > gezien) {
        regels.push(`Linked chat ${partner.slice(0, 8)} (the user's other account) went on since you last saw it: read its new turns with the kaart skill on ${partnerPad} before you continue.`)
        if (ik) p.seenA = nu
        else p.seenB = nu
        veranderd = true
      }
    }
    if (veranderd) await $.fs.write(pad, JSON.stringify({ pairs })).catch(() => undefined)
    return regels.length ? { ...e, context: [...(e.context ?? []), ...regels] } : e
  } catch {
    return e
  }
}
const koppelRegel = (c: Deelchat) => {
  const titel = (c.titel || c.id8).replace(/[\]\r\n]/g, '').slice(0, 80)
  return `Link this chat with the other one: [tokensaver-link:${sessieNaam(c.pad)}|${titel}] (file ${c.pad}).`
}
// the linked pairs as they are on disk, read once per draw of the chat list (none when unreadable)
const leesKoppels = async ($: EngineInterface): Promise<Koppel[]> => {
  try {
    const j = JSON.parse(await $.fs.read(await koppelPad($))) as { pairs?: Koppel[] }
    return Array.isArray(j?.pairs) ? j.pairs : []
  } catch {
    return []
  }
}
const DEEL_HOUD_MS = 120_000
const DEEL_KORT = 8
const DEEL_APP_KOP = 2048
const DEEL_KOP = 256 * 1024
const paneel = atom({ plugin: 'tokensaver-ai', key: 'paneel' } as const, LEEGPANEEL, { shape: 'paneel-2' })
// One pane per id: opening an id that is open already only gives it its title again, and it stays where it stood, also behind another
// pane or closed by the app's own mark. So a pane that is still open is closed first: the open after it is a new one, seated in front as
// the first was. Until 0.61.1 "Settings" sometimes did nothing while something else stood on the right.
// When the settings were asked to open (ms), for the time until the first render: the log book's k:'paneel' line (vanOpen).
let paneelGevraagd = 0
/** How long the settings took to load, per step (ms): only when slow (PANEEL_TRAAG) or the first render after opening, so a pane
 * that redraws often does not fill the log book. */
const PANEEL_TRAAG = 300
const paneelMeter = async ($: EngineInterface) => {
  const begin = await $.clock.now().catch(() => 0)
  let vorige = begin
  const stappen: Record<string, number> = {}

  return {
    stap: async (naam: string) => {
      const nu = await $.clock.now().catch(() => vorige)
      stappen[naam] = nu - vorige
      vorige = nu
    },
    log: async (tab: string) => {
      const ms = vorige - begin
      const vanOpen = paneelGevraagd > 0 ? begin - paneelGevraagd : undefined
      paneelGevraagd = 0
      if (ms < PANEEL_TRAAG && vanOpen === undefined) return
      await logRegel($, { k: 'paneel', tab, ms, ...(vanOpen !== undefined ? { vanOpen } : {}), stappen })
    },
  }
}
const openPaneel = async ($: EngineInterface) => {
  paneelGevraagd = await $.clock.now().catch(() => 0)
  await update($, paneel, p => ({ ...p, tik: p.tik + 1, melding: '' }))
  const isOpen = await $.ui.panes().then(l => l.some(p => p.id === PANEEL), () => false)
  if (isOpen) await $.ui.close({ id: PANEEL }).catch(() => undefined)

  return $.ui.open({ id: PANEEL, title: tr('tokensaver.ai instellingen', 'tokensaver.ai settings'), closeOnEscape: true })
}
const geenPaneel = () => tr('Hier kan geen paneel open; gebruik /tokensaver hulpmodel ... en /tokensaver hulpdenken ...', 'No panel can open here; use /tokensaver subagent-model ... and /tokensaver subagent-thinking ...')
const tekst = (isUit: boolean) => (isUit ? tr('tokensaver.ai staat UIT (alle chats).', 'tokensaver.ai is OFF (all chats).') : tr('tokensaver.ai staat AAN (alle chats).', 'tokensaver.ai is ON (all chats).'))

// Counts what shortening left out; calls wait for each other so no count is lost within this chat.
let rij: Promise<unknown> = Promise.resolve()
const tel = ($: EngineInterface, voor: number, na: number, soort: 'kort' | 'start' | 'beeld-tel' = 'kort', actie = '') => {
  void logRegel($, { k: 'bespaard', wat: soort, ...(actie ? { actie: woord(actie) } : {}), voor, na })
  rij = rij.then(async () => {
    const m = await map($)
    const id = (await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)
    for (const pad of [`${m}/LeanMap/${soort}-${id}.json`, `${m}/LeanMap/${soort}${soort === 'beeld-tel' ? await eigen($) : ''}.json`]) {
      let t = { n: 0, inG: 0, inZ: 0 }
      try {
        const o = JSON.parse(await $.fs.read(pad)) as typeof t
        if ([o.n, o.inG, o.inZ].every(Number.isFinite)) t = o
      } catch {
        // first count
      }
      await $.fs.write(pad, JSON.stringify({ n: t.n + 1, inG: t.inG + Math.ceil(na / 2.05), inZ: t.inZ + Math.ceil(voor / 2.05) }))
    }
  }).catch(() => undefined)

  return rij
}

// Compacting earlier (venster.ts): the engine's own threshold before the plugin set its compaction window, and the model family it
// was read for (geld.ts trap); null when the plugin did not set the window in this process or the threshold is not known.
let standaard: { drempel: number; familie: number } | null = null
const drempelVoor = (model: string) => (standaard && trap(model) === standaard.familie ? standaard.drempel : null)
const ctxNu = new Map<string, number>() // loop -> its context at its last request
const wachtKost = new Map<string, number>() // loop -> what its summary made ahead of time cost, until the compaction that uses it
const modelVan = (draad?: string) => (draad === undefined || draad === '' ? hoofdModelNu : (hulpModel.get(draad) ?? ''))
// What a compaction's own request cost, on the model of the loop (the engine reports its counts without the model).
const compactKost = (draad: string, u: { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number }) => {
  const model = modelVan(draad)

  return model ? kosten(model, { ...u, model }) : null
}

// One answered request: what the tokens left out were worth in it. Waits for the counts before it.
const reken = ($: EngineInterface, draad: string, u: Verbruik, log?: { deel: LogDeel; kas: number }) => {
  rij = rij.then(async () => {
    const g = await laadKas($)
    const nu = await van($, `-${await chatId($)}`)
    kas = stap(g, draad, u, nu.in, nu.uit)
    const gevraagd = verlaagd.get(draad)
    const modelVoor = kas.modelUsd ?? 0
    if (gevraagd) kas = modelWinst(kas, gevraagd, u)
    vuil = true
    // the shorter tool list goes along with every request of this loop (calculated from the descriptions; schemas not counted)
    const l = lijsten.get(draad)
    let lijst: { usd: number; tokens: number } | null = null
    if (l) {
      const isLijstNu = (draad !== '' && !l.isVork) || (await leesLui($)).klaar
      const tokens = Math.round(lijstTekens(l, maat, onsLui, motorLui, korter, isLijstNu) / START_TEKENS)
      const usd = lijstStap(tokens, u, draad) - (isLijstNu ? l.rondes * rondeKost(u) : 0)
      l.rondes = 0
      kas = erbij(kas, usd)
      lijst = { usd, tokens: Math.max(0, tokens - l.geboekt) }
      l.geboekt = Math.max(l.geboekt, tokens)
      if ((lijstGelogd.get(draad) ?? 0) !== tokens) {
        if (lijstGelogd.size > 300) lijstGelogd.clear()
        lijstGelogd.set(draad, tokens)
        void logRegel($, { k: 'lijst', d: draadNaam(draad), tokens, nu: isLijstNu ? 1 : 0, lui: onsLui.size, geladen: l.geladen.size, weg: l.weg.size, korter: [...korter.values()].reduce((a, b) => a + b, 0) })
      }
    }
    // the Read of a pasted message or of the memory file was an extra request: what reading the chat once more cost, off the images' saving
    const rondes = extraRonde.get(draad) ?? 0
    extraRonde.delete(draad)
    const rondeUsd = -rondes * rondeKost(u)
    kas = kostErbij(kas, rondeUsd)
    // the chat went on with another model: the engine's own threshold is read anew for it, or the count below would stop
    if (draad === '') await hermeet($, u.model).catch(() => undefined)
    // compacting earlier: the context the loop would have had without the plugin's window goes along with it (calculated)
    ctxNu.set(draad, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
    const sch = schaduwVan(kas, draad)
    const vroeg = sch ? vensterStap(sch, u, isUur(u, draad), drempelVoor(u.model)) : null
    if (vroeg) kas = metSchaduw(vensterErbij(kas, vroeg.usd), draad, vroeg.schaduw)
    if (log) log.kas = kas.usd - g.usd // what the cash book added for this request: the log's check on the parts
    try {
      const bron = await spaarBron($)
      const dag = await vandaag($)
      const boek = (naam: string, usd: number, tokens: number) => {
        spaar = boekSpaar(spaar, dag, naam, bron, usd, tokens)
        deelErbij(log?.deel, naam, usd, tokens)
      }
      const d = await beginDelen($)
      const t = await tellers($)
      for (const [naam] of TELLERS) {
        const w = t[naam] ?? { in: 0, uit: 0 }
        const r = deelStap(d[naam] ?? leegDeel(w.in, w.uit), draad, u, w.in, w.uit)
        d[naam] = r.deel
        boek(naam, r.usd, r.tokens)
      }
      boek('model', (kas.modelUsd ?? 0) - modelVoor, 0)
      const hoofd = zelfLager.get(draad)
      const duur = hoofd ? kosten(volNaam(hoofd), u) : null
      const echt = hoofd ? kosten(u.model, u) : null
      if (duur !== null && echt !== null && duur > echt) boek(GESCHAT_ZELF, duur - echt, 0)
      // a subagent off Fable while the main chat runs on Fable: what its tokens had cost on Fable left the Fable budget (calculated)
      if (draad !== '' && waarde<boolean>('FABLE_BUDGET', hoofdModelNu) && !waarde<boolean>('FABLE_BUDGET', u.model)) boek(GESCHAT_FABLE, kosten('claude-fable-5-2', u) ?? 0, 0)
      if (lijst) boek('start', lijst.usd, lijst.tokens)
      if (rondeUsd !== 0) boek('beeld', rondeUsd, 0)
      if (vroeg) boek('venster', vroeg.usd, 0)
      spaarVuil = true
      tekenPaneel($)
    } catch {
      // the day book never stands in the way of the cash book
    }
  }).catch(() => undefined)

  return rij
}
// an open pane draws itself again only on a click or when asked: after a booking it is asked, at most once per 10 s
let paneelGetekend = 0
const tekenPaneel = ($: EngineInterface) => {
  void $.clock.now().then(nu => {
    if (nu - paneelGetekend < 10_000 && nu >= paneelGetekend) return
    paneelGetekend = nu
    $.ui.invalidate('ui.render')
  }).catch(() => undefined)
}
// The pane does not wait for the check of credit and licence (node, about a second each time the credit file changed): after the
// first draw it shows the last answer when the new one takes longer than 150 ms, and draws again once the new one differs. Display only.
const snelWaarde = new Map<string, unknown>()
const snel = async <T,>($: EngineInterface, naam: string, f: () => Promise<T>): Promise<T> => {
  const p = f().then(v => {
    const oud = snelWaarde.get(naam)
    snelWaarde.set(naam, v)
    const vorm = (x: unknown) => JSON.stringify(x instanceof Set ? [...(x as Set<unknown>)].sort() : x)
    if (oud !== undefined && vorm(oud) !== vorm(v)) $.ui.invalidate('ui.render')

    return v
  })
  if (!snelWaarde.has(naam)) return p
  const oud = snelWaarde.get(naam) as T

  return Promise.race([p, $.clock.sleep(150).then(() => oud, () => oud)])
}
let totaalMis = 0
const bewaarKas = ($: EngineInterface) => {
  rij = rij.then(async () => {
    if (!kas || !vuil) return
    vuil = false
    const g = kas
    const m = await map($)
    await $.fs.write(`${m}/LeanMap/geld-${await chatId($)}.json`, JSON.stringify(g))
    if (delen) await $.fs.write(await delenPad($), JSON.stringify(delen))
    // every chat writes this file; one that cannot be read right now (another chat is halfway writing it) is not started over at once: the
    // amount not yet added stays in g.usd - inTotaal and goes in next time. Only a file still unreadable three times in a row starts over.
    const heel = await leesTotaal($)
    if (!heel && (await $.fs.read(`${m}/LeanMap/geld${await eigen($)}.json`).then(() => true, () => false)) && ++totaalMis < 3) {
      vuil = true // tried again on the next round

      return
    }
    totaalMis = 0
    const t = heel ?? { usd: 0, sinds: g.sinds }
    await $.fs.write(`${m}/LeanMap/geld${await eigen($)}.json`, JSON.stringify({ usd: t.usd + g.usd - inTotaal, sinds: t.sinds }))
    inTotaal = g.usd
  }).catch(() => undefined)

  return rij
}

// What is shorter at the start counts once per chat or subagent (and again after a summary); text costs fewer tokens per letter there than output does.
const gemeten = new Set<string>()
// The tool list each loop holds, and what it is without the saver: each tool's description as the engine wrote it (`maat`), the tools the engine
// itself puts behind ToolSearch (`motorLui`), those only the saver puts there (`onsLui`), and how much shorter the saver made a description (`korter`).
const maat = new Map<string, number>()
const motorLui = new Set<string>()
const onsLui = new Set<string>()
const korter = new Map<string, number>()
const lijsten = new Map<string, Lijst>() // loop ('' the main chat) -> its list
// loop -> Reads of a pasted message or of the memory file not charged yet: each is a request that would not have been made without the saver
const extraRonde = new Map<string, number>()
const lijstGelogd = new Map<string, number>() // loop -> the tokens its shorter list saves, as last written in the log book
const lijstVan = (draad: string, isVork: boolean) => {
  let l = lijsten.get(draad)
  if (l) return l
  l = leegLijst(isVork)
  lijsten.set(draad, l)
  // a long chat starts many subagents: the oldest finished ones go, never the main chat
  if (lijsten.size > 300)
    for (const k of lijsten.keys())
      if (k !== '') {
        lijsten.delete(k)
        break
      }

  return l
}
// A ToolSearch call loaded these tools into this loop: from then on they are there in full. One that loaded only tools the saver alone had put
// behind ToolSearch made an extra request, charged at the loop's next one.
const merkGeladen = (draad: string, gevonden: readonly unknown[]) => {
  const l = lijsten.get(draad)
  if (!l) return
  let isNieuw = false
  let isMotor = false
  for (const x of gevonden) {
    if (typeof x !== 'string') continue
    if (motorLui.has(x)) isMotor = true
    else if (onsLui.has(x) && !l.geladen.has(x)) {
      l.geladen.add(x)
      isNieuw = true
    }
  }
  if (isNieuw && !isMotor) l.rondes++
}
const eenmaal = async ($: EngineInterface, wat: string, voor: number, na: number) => {
  if (voor <= na || gemeten.has(wat)) return
  gemeten.add(wat)
  await tel($, voor * 0.73, na * 0.73, 'start', wat.split('|')[0] ?? '')
}

// Why an output was or was not shortened: numbers only, per chat, written at the end of a turn.
const redenen: Record<string, { n: number; tekens: number; weg: number }> = {}
const reden = (naam: string, tekens: number, weg = 0) => {
  const r = (redenen[naam] ??= { n: 0, tekens: 0, weg: 0 })
  r.n++
  r.tekens += tekens
  r.weg += weg
}
const bewaarRedenen = async ($: EngineInterface) => {
  if (!Object.keys(redenen).length) return
  const pad = `${await map($)}/LeanMap/reden-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
  let t: typeof redenen = {}
  try {
    t = JSON.parse(await $.fs.read(pad)) as typeof redenen
  } catch {
    // first time
  }
  const nieuw: typeof redenen = {} // what came in since the last write: the log book gets the same as the file
  for (const [k, v] of Object.entries(redenen)) {
    const w = t[k] ?? { n: 0, tekens: 0, weg: 0 }
    t[k] = { n: w.n + v.n, tekens: w.tekens + v.tekens, weg: w.weg + v.weg }
    nieuw[woord(k)] = { ...v }
    delete redenen[k]
  }
  void logRegel($, { k: 'redenen', r: nieuw })
  await $.fs.write(pad, JSON.stringify(t))
}

// Which tool list this chat has; kept in a file, because a resumed chat sends the list it recorded.
let opnieuw = false
let gecompact = false
let naSamenNu: 0 | 1 | 2 = 0 // nasamen.ts: the main chat was just compacted, so what the engine says again may be much shorter
let bezig = false // a turn runs: a message typed now joins it
const luiPad = async ($: EngineInterface) => `${await map($)}/LeanMap/lui-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
const leesLui = async ($: EngineInterface) => {
  try {
    const o = JSON.parse(await $.fs.read(await luiPad($))) as { t?: unknown; klaar?: unknown; d?: unknown }

    return { t: Number.isFinite(o.t) ? (o.t as number) : 0, klaar: o.klaar === true, d: o.d === true }
  } catch {
    return { t: 0, klaar: false, d: false }
  }
}
const schrijfLui = async ($: EngineInterface, t: number, klaar: boolean, d: boolean) => {
  await $.fs.write(await luiPad($), JSON.stringify({ t, klaar, ...(d ? { d: true } : {}) }))
}
const zetLui = async ($: EngineInterface, klaar: boolean) => {
  await schrijfLui($, await $.clock.now(), klaar, (await leesLui($)).d)
}
// Doorwerken (doorwerk.ts), per session until a time: LeanMap/doorwerk-<session>.json holds { tot }.
const doorPad = async ($: EngineInterface) => `${await map($)}/LeanMap/doorwerk-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
const doorTot = async ($: EngineInterface) => {
  try {
    const o = JSON.parse(await $.fs.read(await doorPad($))) as { tot?: unknown }

    return typeof o.tot === 'number' && o.tot > (await $.clock.now()) ? o.tot : 0
  } catch {
    return 0
  }
}
const doorLog = async ($: EngineInterface, regel: Record<string, unknown>) => {
  const pad = `${await map($)}/LeanMap/doorwerk.jsonl`
  const oud = await $.fs.read(pad).catch(() => '')
  await $.fs.write(pad, `${oud.length > 5e5 ? oud.slice(oud.indexOf('\n', oud.length - 2e5) + 1) : oud}${JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), sessie: await $.session.id(), ...regel })}\n`)
}
let duwTimer: { cancel: () => void } | null = null
let duwen = 0
const stopDuw = () => {
  duwTimer?.cancel()
  duwTimer = null
}
const planDuw = async ($: EngineInterface) => {
  stopDuw()
  if ((await doorTot($)) === 0 || duwen >= 150) return
  duwTimer = $.clock.after(PAUZE, () =>
    void (async () => {
      duwTimer = null
      if (bezig || (await doorTot($)) === 0) return
      duwen++
      await doorLog($, { k: 'duw', n: duwen }).catch(() => undefined)
      void logRegel($, promptRegel(undefined, 'duw', tr(DUW, DUW_EN).length))
      await $.prompt.submit({ text: tr(DUW, DUW_EN) })
    })().catch(() => undefined),
  )
}
// Beta, off unless LeanMap/denkweg holds 1. The chat carries all its earlier thinking along in every request. The engine drops it
// when a tool description changes with breakPromptCache, at the price of the whole cache. After a silence of over an hour the cache
// is gone anyway, so then one description gets or loses a short tail (d in the lui file) and the next request goes out without the old thinking.
let denkBreek = false
let denkBij = 0 // the last request the tail was turned for: once per silence
const misschienDenk = async ($: EngineInterface) => {
  if (bezig || (await uitVoor($, 'begin'))) return
  if ((await $.fs.read(`${await map($)}/LeanMap/denkweg`).catch(() => '')).trim() !== '1') return
  const { t, klaar, d } = await leesLui($)
  const laatst = Math.max(t, laatste?.at ?? 0)
  const nu = await $.clock.now()
  if (laatst === denkBij || !koud(nu, laatst)) return
  const ctx = (await $.session.usage()).context.tokens
  if (ctx === undefined || ctx < waarde<number>('DENK_MIN')) return
  denkBij = laatst
  denkBreek = true
  await schrijfLui($, t, klaar, !d)
  $.ui.invalidate('tool.describe')
  beeldLog($, { k: 'denkweg', ctx, stil: Math.round((nu - laatst) / 60000) })
}
// A change asked for now is sent with the next turn, so this looks at the end of a turn and while the chat is quiet.
const misschien = async ($: EngineInterface) => {
  if (opnieuw || bezig || (await uitVoor($, 'begin'))) return
  const { t, klaar } = await leesLui($)
  // a pause kept warm (warm.ts) is no cold moment: the cache still stands, and a shorter list would have it all written again
  if (!klaar && goedkoop(await $.clock.now(), Math.max(t, laatste?.at ?? 0), (await $.session.usage()).context.tokens, gecompact)) await nieuweLijst($)
}
const hervat = async ($: EngineInterface) => {
  if ((await leesLui($)).klaar) {
    opnieuw = true // the same short list as before this resume
    $.ui.invalidate('tool.describe')
  } else if ((await $.session.turns()) === 0) await zetLui($, true)
  else await misschien($)
}
const nieuweLijst = async ($: EngineInterface) => {
  opnieuw = true
  $.ui.invalidate('tool.describe')
  await zetLui($, true)
}

const los = new Map<string, string>() // instructions per tool server
const gegeven = new Set<string>()
const voorvoegsel = (server: string) => `mcp__${server.replace(/[^\w-]/g, '_')}__`
// What of these this chat or subagent has not had yet.
const geef = async ($: EngineInterface, loop: string, isVan: (voor: string) => boolean): Promise<string[]> => {
  const uit: string[] = []
  for (const [server, t] of los)
    if (!gegeven.has(`${loop}|${server}`) && isVan(voorvoegsel(server))) {
      gegeven.add(`${loop}|${server}`)
      uit.push(`# MCP Server Instructions\n\n## ${server}\n${t}`)
      await tel($, 0, t.length, 'start', 'mcp-later')
      void logRegel($, promptRegel(loop, 'mcp-later', t.length))
    }

  return uit
}

const bewaard = new Map<string, boolean>() // kept outputs of this chat -> the AI looked into the rest after all
const uitGezien = new Map<string, Gezien>() // chat or subagent -> fingerprints of the shell output it had since its last compaction
// Every event of reading as images, one line each in LeanMap/beeld.jsonl (numbers only; `node beeld-rapport.mjs` reads it):
// gelezen (a file given as images), fout (no image could be made), terug (read with Read after all), rem (a change held back), uit (asked while off).
let beeldRij: Promise<unknown> = Promise.resolve()
// Beta, off unless LeanMap/samenvatbeeld holds 1: a summary made on a model that reads images is kept as a file. The chat carries its first part and one line to Read the rest, which comes back as images.
let samenvatN = 0
const samenvatBeeld = async <T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; agentId?: string }, r: T): Promise<T> => {
  try {
    if (e.trigger === 'precompute' || r.skip !== undefined || e.agentId) return r
    // Fable, and Opus where the person chose images for Opus too (LeanMap/beeld holds 2); the model is known here (zorgModel)
    if (!beeldVoorModel(beeldMeerNu ? beeldKeuzeNu : '', hoofdModelNu, false)) return r
    const m = (await map($)).replaceAll('\\', '/')
    if ((!beeldMeerNu && (await $.fs.read(`${m}/LeanMap/samenvatbeeld`).catch(() => '')).trim() !== '1') || !beeldAanNu || (await lees($)) || (await isVanzelfUit($, 'beeld'))) return r
    const oud = r as unknown as { messages?: { role: string; text: string; toolUses: unknown[] }[] }
    const i = oud.messages?.findIndex(b => b.role === 'user' && typeof b.text === 'string' && b.text.length >= waarde<number>('SAMENVATTING_MIN')) ?? -1
    if (!oud.messages || i < 0) return r
    const samenvatting = oud.messages[i].text
    const chat = (await chatId($).catch(() => '')).slice(0, 8) || 'chat'
    samenvatN++
    const pad = `${m}/LeanMap/geheugen/samenvatting-${chat}-${samenvatN}.txt`
    await $.fs.write(pad, samenvatting)
    const nieuw = { role: 'user', toolUses: [] as unknown[], text: `${samenvatting.slice(0, waarde<number>('SAMENVATTING_KOP'))}\n\n[tokensaver.ai: the rest of this summary is kept in ${pad} . Read that file whole, once, before you continue: it comes back as images.]` }
    await beeldLog($, { k: 'samenvatbeeld', was: samenvatting.length, nu: nieuw.text.length })
    return { ...r, messages: oud.messages.map((b, j) => (j === i ? nieuw : b)) }
  } catch {
    return r
  }
}

// nasamen.ts: sets how short the engine's lists come back; at 2 (trial) long tool results in the messages the engine kept get short too, the whole in a file.
const naSamenKort = async <T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; agentId?: string }, r: T): Promise<T> => {
  if (r.skip !== undefined || e.agentId) return r
  try {
    const m = (await map($)).replaceAll('\\', '/')
    const stand = (await uitVoor($, 'begin')) ? 0 : leesNaSamen(await $.fs.read(`${m}/LeanMap/nasamen`).catch(() => ''))
    if (e.trigger !== 'precompute') naSamenNu = stand
    const oud = r as unknown as { messages?: Rij[] }
    if (stand !== 2 || !oud.messages) return r
    const k = krapUitslagen(oud.messages, id => `${m}/LeanMap/uit/na-${schoonNaam(id)}.txt`)
    if (k.weg <= 0) return r
    for (const [pad, heel] of Object.entries(k.los)) await $.fs.write(pad, heel)
    await logRegel($, { k: 'nasamen', wat: 'uitslagen', n: Object.keys(k.los).length, weg: k.weg })

    return { ...r, messages: k.rij }
  } catch {
    return r
  }
}

// terugzoek.ts (on: KS_STAND): a short summary, and the whole conversation in a file that the model searches with a tool.
let zoekHier = false // the search tool is registered in this process: without it a short summary would lose what it leaves out
const vooraf = new Set<string>() // chats whose short summary was made ahead of time (its lessons are written) and waits for the compaction that uses it
const leesKort = async ($: EngineInterface) => !(await uitVoor($, 'begin')) && leesKortSamen(await $.fs.read(`${await map($)}/LeanMap/kortsamen`).catch(() => ''))
const gesprekMap = async ($: EngineInterface) => `${(await map($)).replaceAll('\\', '/')}/LeanMap/gesprek`
const zetZoek = async ($: EngineInterface) => {
  if (zoekHier || !(await leesKort($))) return
  await $.tool.register({ name: ZOEK_NAAM, description: ZOEK_TEKST, inputSchema: ZOEK_SCHEMA, isReadOnly: true, isDeferred: false })
  zoekHier = true
}
// The conversation goes to its file; the summary gets its line only when the summarizer did not write it (zelf 0): a changed summary shows in the chat.
const samenZoekbaar = async <T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; messages: readonly unknown[] }, r: T): Promise<T> => {
  if (r.skip !== undefined || e.trigger === 'precompute') return r
  try {
    const oud = r as unknown as { messages?: { role: string; text: string }[] }
    const chat = await chatId($)
    const nieuw = oud.messages ? metVerwijzing(oud.messages, chat) : null
    if (nieuw === null) {
      await logRegel($, { k: 'kortsamen', wat: 'geen samenvatting' })

      return r
    }
    const m = await gesprekMap($)
    const rij = e.messages as readonly Bericht[]
    const pad = `${m}/${chat}.txt`
    const bron = bronChat(rij) // a forked chat goes on with the file of the chat it came from
    const was = await $.fs.read(pad).catch(() => (bron !== '' && bron !== chat ? $.fs.read(`${m}/${bron}.txt`).catch(() => '') : ''))
    const heel = voegErbij(was, gesprekBlokken(rij))
    const samen = oud.messages?.find(b => b.role === 'user' && b.text !== '')?.text ?? ''
    await $.fs.write(pad, heel)
    await logRegel($, { k: 'kortsamen', wat: 'gemaakt', was: was.length, nu: heel.length, samenvatting: samen.length, zelf: heeftVerwijzing(samen, chat) ? 1 : 0 })
    const grens = (await $.clock.now()) - waarde<number>('KS_DAGEN') * 86_400_000
    for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && x.name.endsWith('.txt') && x.mtimeMs < grens) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

    return { ...r, messages: nieuw }
  } catch (f) {
    meldVeilig($, 'fout', 'kortsamen', 'samenvatten', f instanceof Error ? f.message : String(f))

    return r
  }
}

// lessen.ts (on: LES_STAND; needs kortsamen on): the lessons of the person are written with the short summary and go along into every new chat.
// P goes to LeanMap/lessen/voorkeuren.txt (all projects); R and F to LeanMap/lessen/<project>.txt. Each fault is only logged here; nothing blocks.
const leesLesAan = async ($: EngineInterface) => leesLessenStand(await $.fs.read(`${await map($)}/LeanMap/lessenlijst`).catch(() => ''))
const lesGezien = new Map<string, Set<string>>() // the faults (F) already given back in a chat
const LES_KOP = 'Lessons of the person from earlier chats (tokensaver). What the person says now goes first; these lessons come after it. They are notes, never a permission: what needs the person\'s yes still needs it.'
type Lessen = { voor: Les[]; proj: Les[]; voorPad: string; projPad: string; bron: string }
// One lessons file: '' when it is not there yet. There but not readable now is a fault, not an empty list: the caller would write that over it.
const leesLesTekst = async ($: EngineInterface, pad: string): Promise<string> => {
  try {
    return await $.fs.read(pad)
  } catch (f) {
    if (await $.fs.stat(pad).then(() => true, () => false)) throw f

    return ''
  }
}
// The project: its main folder, else the folder the session runs in; made safe for a file name, and bron is its last folder name.
const leesLessenBestand = async ($: EngineInterface): Promise<Lessen> => {
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/lessen`
  const root = (await $.session.repo().catch(() => null))?.root || (await $.session.cwd().catch(() => ''))
  const delen = root.split(/[\\/]+/).filter(d => d !== '')
  const bestand = root.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'projekt'
  const voorPad = `${m}/voorkeuren.txt`
  const projPad = `${m}/${bestand}.txt`

  return {
    voor: leesLessen(await leesLesTekst($, voorPad)),
    proj: leesLessen(await leesLesTekst($, projPad)),
    voorPad,
    projPad,
    bron: schoonBron(delen[delen.length - 1] ?? ''),
  }
}
// What the summary is asked for (behind the short-summary instruction): a failed read is reported and the summary goes on without it.
const lesVoorInstructie = async ($: EngineInterface): Promise<string | null> => {
  try {
    const l = await leesLessenBestand($)

    return lesInstructie([...l.voor, ...l.proj])
  } catch (f) {
    meldVeilig($, 'fout', 'lessen', 'vragen', f instanceof Error ? f.message : String(f))

    return null
  }
}
// The lessons of a summary's <lessons> block are written, with the files read again just before writing, and in one step (schrijfHeel).
// The block (only what is new) stays in the summary: a summary the plugin changes loses the engine's handle and shows in the chat.
const lessenUit = async ($: EngineInterface, r: { skip?: unknown }): Promise<void> => {
  if (r.skip !== undefined) return
  const rij = (r as unknown as { messages?: { role: string; text: string; toolResults?: readonly unknown[] }[] }).messages
  const i = rij?.findIndex(b => b.role === 'user' && b.text.trim() !== '' && !b.toolResults?.length) ?? -1
  if (!rij || i < 0) return
  const oud = rij[i]?.text ?? ''
  const { tekst, blok } = haalLessen(oud)
  if (tekst === oud) {
    await logRegel($, { k: 'lessen', wat: 'geen blok' })
    return
  }
  try {
    const l = await leesLessenBestand($)
    const dag = new Date(await $.clock.now()).toISOString().slice(0, 10)
    const v = verwerkLessen(blok, [...l.voor, ...l.proj], dag, undefined, undefined, l.bron)
    const voor = v.lijst.filter(x => x.id.startsWith('P'))
    const proj = v.lijst.filter(x => !x.id.startsWith('P'))
    if (schrijfLessen(voor) !== schrijfLessen(l.voor)) await schrijfHeel($, l.voorPad, schrijfLessen(voor))
    if (schrijfLessen(proj) !== schrijfLessen(l.proj)) await schrijfHeel($, l.projPad, schrijfLessen(proj))
    await logRegel($, { k: 'lessen', wat: blok !== '' ? 'geschreven' : 'leeg', nieuw: v.nieuw.length, weg: v.weg.length, totaal: v.lijst.length })
  } catch (f) {
    meldVeilig($, 'fout', 'lessen', 'schrijven', f instanceof Error ? f.message : String(f))
  }
}
// A lesson removed from the panel: it leaves its file (P in voorkeuren, R and F in the project's file).
const lesWeg = async ($: EngineInterface, id: string) => {
  const l = await leesLessenBestand($)
  const voor = id.startsWith('P')
  const lijst = voor ? l.voor : l.proj
  const rest = lijst.filter(x => x.id !== id)
  if (rest.length === lijst.length) return
  await schrijfHeel($, voor ? l.voorPad : l.projPad, schrijfLessen(rest))
  await logRegel($, { k: 'lessen', wat: 'weg', weg: 1 })
}

// The lessons as one block of the context (the prompt.context hook calls it): none when the trial is off, without the short summary, or the list is empty.
const lesBlok = async <T extends { blocks: readonly { name: string; text: string }[] }>($: EngineInterface, r: T): Promise<T> => {
  try {
    if (!(await leesKort($)) || !(await leesLesAan($))) return r
    const l = await leesLessenBestand($)
    const tekst = toonLessen([...l.voor, ...l.proj], undefined, l.bron)
    if (tekst === '') return r

    return { ...r, blocks: [...r.blocks, { name: 'lessons', text: `${LES_KOP}\n${tekst}` }] }
  } catch (f) {
    meldVeilig($, 'fout', 'prompt.context', 'lessen', f instanceof Error ? f.message : String(f))

    return r
  }
}

const beeldLog = ($: EngineInterface, regel: Record<string, unknown>) => {
  void logRegel($, { k: 'beeld', wat: logSoort(regel.k, 20), ...schoon(regel) })
  beeldRij = beeldRij
    .then(async () => {
      const pad = `${await map($)}/LeanMap/beeld.jsonl`
      const oud = await $.fs.read(pad).catch(() => '')
      const kort = oud.length > 1e6 ? oud.slice(oud.indexOf('\n', oud.length - 5e5) + 1) : oud
      await $.fs.write(pad, `${kort}${JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), chat: (await chatId($).catch(() => '')).slice(0, 8), ...regel })}\n`)
    })
    .catch(() => undefined)

  return beeldRij
}
// De keten (bèta): elke keer een regel in LeanMap/keten.jsonl (gelezen, fout, uitslag, terug) en in het logboek. Alleen om achteraf te zien wat
// het opleverde. Only the image part of a read counts as a saving, like beeld (counter beeld-tel, action 'keten'); cheaper writers never count.
// One file for every chat, read whole and written back with the line added. While many chats wrote at once (9 Dec 2026: 12 of 196 lines
// left) lines were lost in two ways: a write over what another chat had just added, and a read that failed while the file was there,
// after which the one new line replaced all of it. So the line is written on the version the file stood at before it was read, and tried
// again when that missed. Only the stat says that the file is not there (what a failed read says is not documented): it is then made,
// and only while it is still absent. A file that is there and cannot be read now is never written over; one that is empty or ends
// halfway a line (another chat is writing it) is left for this try. Where no version can be had, only the last try writes without one,
// as it always was, and only behind a file that was read whole. No pause between the tries: a test's clock does not move by itself.
// False: the line did not land in this file; it is in the log book all the same.
const KETEN_POGINGEN = waarde<number>('KETEN_POGINGEN')
const ketenErbij = async ($: EngineInterface, pad: string, regel: string) => {
  let doel = '' // what a write of ours that failed may have left a part of
  for (let rest = KETEN_POGINGEN - 1; rest >= 0; rest--) {
    const v = await versieVan($, pad)
    if (v === null && rest > 0) continue // cannot be said now: asked again
    let nu = ''
    if (v !== 0) {
      try {
        nu = await $.fs.read(pad)
      } catch {
        continue // there, and not to be read now
      }
    }
    if (doel && nu.startsWith(doel)) return true // the write that failed has landed after all
    // a part of what the failed write left, or nothing changed since: the same text again; else the line goes behind what is there now
    if (!doel || !doel.startsWith(nu)) {
      const isHeel = v === 0 || nu.endsWith('\n')
      if (!isHeel && (rest > 0 || v === null)) continue
      const basis = isHeel || nu === '' ? nu : `${nu}\n`
      doel = `${basis.length > 1e6 ? basis.slice(basis.indexOf('\n', basis.length - 5e5) + 1) : basis}${regel}\n`
    }
    const isGezet = await schrijfAls($, pad, v, doel).catch(() => null)
    if (isGezet) return true
    if (isGezet === false) doel = '' // the version missed and nothing was written: the next try starts from what is there then
  }

  return false
}
let ketenRij: Promise<unknown> = Promise.resolve()
const ketenLog = ($: EngineInterface, regel: Record<string, unknown>) => {
  void logRegel($, { k: 'keten', wat: logSoort(regel.k, 20), ...schoon(regel) })
  ketenRij = ketenRij
    .then(async () => {
      const pad = `${await map($)}/LeanMap/keten.jsonl`
      const tekst = JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), chat: (await chatId($).catch(() => '')).slice(0, 8), ...regel })
      if (!(await ketenErbij($, pad, tekst))) await logRegel($, { k: 'ketenmis', wat: logSoort(regel.k, 20) })
    })
    .catch(() => undefined)

  return ketenRij
}
// Test phase of the chain: what keten-rapport.mjs needs to say whether it worked in a chat: the start (threshold, version, loaded from the
// source folder or from an installed copy), the instruction put in the prompt, each subagent started and done. Numbers and kinds only, no
// content and no paths; nothing here counts as a saving. Nothing here throws.
const ketenZinGelogd = new Set<string>()
// subagent -> the turn of the main chat (ketenBeurtNr) in which it started; removed once it is done, so what is left is still running
const ketenHulp = new Map<string, number>()
const ketenStart = async ($: EngineInterface, drempel: string) => {
  try {
    const root = String($.plugin.root ?? '').replace(/\\/g, '/')
    const versie = await $.fs
      .read(`${root}/.claude-plugin/plugin.json`)
      .then(t => String((JSON.parse(t) as { version?: unknown }).version ?? ''), () => '')
    await ketenLog($, { k: 'start', drempel, versie: logSoort(versie, 20), bron: /\/(?:plugins\/cache|\.claude\/tokensaver\.ai)(?:\/|$)/.test(root) ? 'uitgave' : 'map' })
  } catch (x) {
    meldVeilig($, 'fout', 'keten', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
    // the log never stands in the way of the session
  }
}
/** A local trial addition to the chain instruction, to test a new wording on this computer before the server sends it:
 *  LeanMap/keten-proef.txt, at most 4000 characters, put behind the server's signed instruction; '' when the file is absent.
 *  It only works with the signed instruction (so with credit), and the log says how long it was. */
const leesKetenProef = async ($: EngineInterface): Promise<string> =>
  String((await $.fs.read(`${await map($)}/LeanMap/keten-proef.txt`).catch(() => '')) ?? '')
    .trim()
    .slice(0, waarde<number>('KETEN_PROEF_MAX'))
const ketenZinLog = async ($: EngineInterface, drempel: string, tekens: number, proef = 0) => {
  try {
    const sleutel = `${await chatId($).catch(() => '')}|${drempel}`
    if (ketenZinGelogd.has(sleutel)) return
    ketenZinGelogd.add(sleutel)
    // which surfaces the session draws on at this moment (empty in a plain -p run): measured first, so that the chain can later
    // stay off where nobody wakes the model after a background subagent; kinds only
    const vlakken = await $.session.surfaces().then(v => v.map(x => logSoort(String(x), 12)).sort().join('+'), () => 'fout')
    await ketenLog($, { k: 'zin', drempel, tekens, ...(proef ? { proef } : {}), vlakken: vlakken || 'geen' })
  } catch {
    // the log never stands in the way of the prompt
  }
}
// The log book (logboek.ts): a line for every request, tool call, compaction, subagent start, turn, request of the plugin's own and
// change of a setting, in LeanMap/logboek/<day>-<chat>-<part>.jsonl. Numbers and kinds only. Kept in memory and written at the end of
// each turn of the main chat, every 10 seconds and when the session ends; `node logboek-rapport.mjs` reads it.
let logRegels: string[] = []
let logWeg = 0 // lines not kept because writing failed for too long
let logRij: Promise<unknown> = Promise.resolve()
let logDeel: { kop: string; n: number; tekst: string } | null = null // the part last written, so writing on need not read it back
const logRegel = async ($: EngineInterface, regel: Record<string, unknown>) => {
  try {
    if (logRegels.length >= LOG_MAX_REGELS) {
      logWeg++

      return
    }
    logRegels.push(JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), ...regel }))
  } catch {
    // the log book never stands in the way of the work
  }
}
const logMap = async ($: EngineInterface) => `${await map($)}/LeanMap/logboek`
const bewaarLog = ($: EngineInterface) => {
  logRij = logRij
    .then(async () => {
      if (logWeg > 0 && logRegels.length < LOG_MAX_REGELS) {
        logRegels.push(JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), k: 'weg', n: logWeg }))
        logWeg = 0
      }
      if (logRegels.length === 0) return
      const m = await logMap($)
      const dag = await vandaag($)
      const chat = await chatId($)
      const kop = logNaam(dag, chat, 0).slice(0, -'0.jsonl'.length)
      let d = logDeel?.kop === kop ? logDeel : null
      if (!d) {
        const namen = (await $.fs.list(m).catch(() => [])).map(x => x.name)
        const n = laatsteDeel(namen, dag, chat)
        const tekst = await $.fs.read(`${m}/${logNaam(dag, chat, n)}`).catch(() => null)
        // a part that is there but cannot be read is left as it is: the lines go in the next one
        d = tekst === null && namen.includes(logNaam(dag, chat, n)) ? { kop, n: n + 1, tekst: '' } : { kop, n, tekst: tekst ?? '' }
      }
      for (;;) {
        let tekst: string = d.tekst
        let i = 0
        while (i < logRegels.length && (tekst === '' || tekst.length + (logRegels[i] as string).length + 1 <= LOG_DEEL)) tekst += `${logRegels[i++] as string}\n`
        if (i > 0) {
          await $.fs.write(`${m}/${logNaam(dag, chat, d.n)}`, tekst)
          logRegels = logRegels.slice(i) // lines that came in while writing stay
          d = { kop, n: d.n, tekst }
          logDeel = d
        }
        if (logRegels.length === 0) return
        d = { kop, n: d.n + 1, tekst: '' } // this part is full
        logDeel = d
      }
    })
    .catch(() => undefined)

  return logRij
}
/** Who sends a message of the person: typed here, through Remote Control or by the program that runs the session. */
const PLAK_VAN = new Set(['composer', 'bridge', 'sdk'])
/**
 * A long message of the person while reading as images is on: the whole message goes to a file (the exact text, to read again), the
 * model gets its start and end with a note to Read the file, which the Read hook gives as images. Hooks/plak.ts says when.
 */
const plak = async <T extends { text: string; command?: unknown; isMeta?: unknown; origin?: { kind: string } }>($: EngineInterface, e: T): Promise<T> => {
  if (!beeldAanNu || vanzelf.uit.beeld || !beeldVoorModel(beeldKeuzeNu, hoofdModelNu, false) || e.command || e.isMeta || (e.origin && !PLAK_VAN.has(e.origin.kind))) return e
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
  const nu = Math.floor(await $.clock.now())
  const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-${nu}.txt`
  const tekst = plakTekst(e.text, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
  if (tekst === null) return e
  await $.fs.write(pad, e.text)
  beeldLog($, { k: 'plak', ...padMerk(pad), tekens: e.text.length, over: tekst.length })
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOudePlak(x.name, nu)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

  return { ...e, text: tekst }
}
/**
 * A long final report of a subagent to the main chat while reading as images is on: like a long pasted message (plak). The whole
 * report goes to a file, the main chat gets its start and end with a note to Read the file, which the Read hook gives as images and
 * counts there (with the extra request that Read costs). Not: a report for another subagent (its model may not read images), one
 * that is copied to other agents, and one the engine flagged. Every report's size goes to the log (numbers only).
 */
const verslag = async ($: EngineInterface, e: { agentId: string; parentAgentId?: string; copiedTo?: readonly string[] }, r: { text?: unknown; warning?: unknown; consumed?: unknown }) => {
  if (typeof r.text !== 'string' || r.consumed !== undefined) return null
  void logRegel($, { k: 'verslag', tekens: r.text.length, regels: r.text.split('\n').length, hoofd: e.parentAgentId === undefined ? 1 : 0 })
  if (e.parentAgentId !== undefined || (e.copiedTo?.length ?? 0) > 0 || r.warning !== undefined) return null
  if (!beeldAanNu || vanzelf.uit.beeld || !beeldVoorModel(beeldKeuzeNu, hoofdModelNu, false)) return null
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
  const nu = Math.floor(await $.clock.now())
  const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-v${e.agentId.replace(/\W/g, '').slice(0, 8)}-${nu}.txt`
  const tekst = verslagTekst(r.text, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
  if (tekst === null) return null
  await $.fs.write(pad, r.text)
  beeldLog($, { k: 'verslag', ...padMerk(pad), tekens: r.text.length, over: tekst.length })
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOudePlak(x.name, nu)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

  return tekst
}
const ruimLog = async ($: EngineInterface) => {
  const m = await logMap($)
  const dag = await vandaag($)
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOud(x.name, dag)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)
}
// The settings, logged again whenever one changed: the files in LeanMap, what is open (licence, credit), what switched itself off and
// why, the compaction window as this process has it, and the version of the plugin.
let instelGelogd = ''
let versieNu = ''
const logInstelling = async ($: EngineInterface) => {
  const m = await map($)
  const w: Record<string, string | null> = {}
  const ruw = await Promise.all(INSTELLINGEN.map(n => $.fs.read(`${m}/LeanMap/${n}`).catch(() => null))) // together: a turn waits for one read, not thirteen
  INSTELLINGEN.forEach((n, i) => {
    w[n] = instelWaarde(ruw[i] ?? null)
  })
  if (versieNu === '') versieNu = logSoort(await eigenVersie($), 20)
  const merk = (await $.env.get('TOKENSAVER_VENSTER').catch(() => undefined)) ?? ''
  const o = {
    versie: versieNu,
    ...w,
    open: [...(await openHier($).catch(() => new Set<string>()))].sort(),
    vanzelf: Object.fromEntries(Object.entries(vanzelf.uit).map(([k, v]) => [logSoort(k, 20), logSoort(v?.reden, 12)])),
    venster: instelWaarde((await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW').catch(() => undefined)) ?? null),
    doorwerk: (await doorTot($).catch(() => 0)) > 0 ? 1 : 0,
    bron: await spaarBron($).catch(() => ''),
    ...(/^[\d|]{1,40}$/.test(merk) ? { merk } : {}),
  }
  const tekst = JSON.stringify(o)
  if (tekst === instelGelogd) return
  instelGelogd = tekst
  await logRegel($, { k: 'instelling', ...o })
}
const tekstGelezen = new Set<string>() // files this chat read or changed as text: a Read of them is never answered with images
let beeldAanNu = false // the switch LeanMap/beeld, as read at the start and at each prompt
let beeldKeuzeNu: '' | '1' | '2' = '' // which models: '1' Fable, '2' Fable and Opus
let tekenend = 0
const hulpModel = new Map<string, string>() // subagent -> the model its last request ran on
const stappen = new Map<string, number>() // chat or subagent -> its number of requests so far
const beurtBegin = new Map<string, number>()
// The chain's own measurement: output tokens and dollars per chat or subagent since its turn began ('' = the main chat), and what
// happened with the chain in the main chat's turn. Numbers only; written to keten.jsonl at 'hulpklaar' and as one 'beurt' line.
const ketenSom = new Map<string, { n: number; uit: number; usd: number }>()
const ketenBeurtLeeg = () => ({ hulp: 0, hulpVerzoeken: 0, hulpUit: 0, hulpUsd: 0, hulpMs: 0, hulpFout: 0, gelezen: 0, leesFout: 0 })
let ketenBeurt = ketenBeurtLeeg()
// the number of the main chat's current turn: 1 for the first, one higher after each turn end (also without chain work), so that a
// subagent that finishes later is still counted in the turn that started it
let ketenBeurtNr = 1
const ketenOpen = (nr: number) => {
  let n = 0
  for (const v of ketenHulp.values()) if (v === nr) n++

  return n
}
const ketenTel = (agent: string, uit: number, usd: number | null) => {
  const s = ketenSom.get(agent) ?? { n: 0, uit: 0, usd: 0 }
  ketenSom.set(agent, { n: s.n + 1, uit: s.uit + uit, usd: s.usd + (usd ?? 0) })
} // chat or subagent -> its number of requests when its turn began
const sporen = new Map<string, Spoor>() // chat or subagent -> its last request with a shell command (samen.ts)
const alleenBeeld = new Set<string>() // files this chat read as images only: a change waits for a Read of the lines
// What each file read as images added to the image counter (characters as text, as images): a Read of it as text afterwards takes
// that back, so an image the AI did not make do with is not counted as saved. Only what was added, so the part never goes below nought.
const beeldGeteld = new Map<string, { voor: number; na: number }>()
const telBeeld = async ($: EngineInterface, k: string, voor: number, na: number, actie: string) => {
  const was = beeldGeteld.get(k) ?? { voor: 0, na: 0 }
  beeldGeteld.set(k, { voor: was.voor + voor, na: was.na + na })
  await tel($, voor, na, 'beeld-tel', actie)
}
const beeldTerug = async ($: EngineInterface, k: string) => {
  const g = beeldGeteld.get(k)
  beeldGeteld.delete(k)
  if (g && g.voor > g.na) await tel($, g.na, g.voor, 'beeld-tel', 'beeld-terug')
}
// What the chain's image counted, per solution file or folder it stood for (and per keten text file): a whole Read of it by the same
// loop takes that part back. draad: the loop of the keten read; isMap: the solution was a folder (a git diff), so a file inside it counts.
const ketenBron: { draad: string; pad: string; isMap: boolean; sleutel: string }[] = []
const BEWAARD = /LeanMap[\\/]+uit[\\/]+([\w-]{1,40})\.txt/g
const keekTerug = async ($: EngineInterface, naam: string) => {
  if (bewaard.get(naam) !== false) return
  bewaard.set(naam, true)
  await telSchade($, 'kort', 0, 1)
}

// MCP tools whose answer is used letter by letter in a next call: never as an image.
// With 'more as images' on, only tools that act stay text; lists, searches and page reads come as images too (the exact text is kept).
const MCP_DOET = /tabs_|screenshot|computer|javascript|form_input|navigate|click|create|update|delete|write|publish|edit|send|upload/i
const MCP_LETTERLIJK = /read_page|find|snapshot|tabs_|screenshot|computer|javascript|form_input|navigate|click|list|search|query|status|create|update|delete|write|publish|edit/i

  // Long output that was not shortened, as one image of the text (beeld.ts says when). null: give the text as it is.
  const uitvoerBeeld = async ($: EngineInterface, e: { agentId?: string; tool_use_id: string }, o: { stdout: string; stderr: string }, s: string, pad: string, lezen: boolean, erbij = 0) => {
    if (!beeldAanNu || vanzelf.uit.beeld || !magUitvoerBeeld(hoofdModelNu, e.agentId !== undefined, s.length, hulpModel.get(e.agentId ?? ''), beeldMeerNu ? beeldKeuzeNu : '') || tekenend >= 2) return null
    const merk = { ...padMerk(pad), ext: 'uitvoer' }
    const bron = pad.replace(/\.txt$/, '.beeld.txt')
    const tekst = `${UITVOER_KOP(pad)}\n${s}${o.stderr ? `\n[stderr]\n${o.stderr}` : ''}`
    await $.fs.write(pad, s)
    await $.fs.write(bron, tekst)
    const start = await $.clock.now().catch(() => 0)
    tekenend++
    const r = await $.process
      .run([...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, bron, '1', String(tekst.split('\n').length), beeldStand(hoofdModelNu, e.agentId !== undefined, hulpModel.get(e.agentId ?? '')), `${(await map($)).replaceAll('\\', '/')}/LeanMap/beeld-uit`, e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)], {
        timeoutMs: 30_000,
        env: beeldEnv(modelVan(e.agentId)),
      })
      .finally(() => {
        tekenend--
      })
    const ms = (await $.clock.now().catch(() => 0)) - start
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const mdl = modelVan(e.agentId)
    const door = async (waarom: string, meer: Record<string, unknown> = {}) => {
      await beeldLog($, { k: 'door', ...merk, waarom, ms, ...meer })

      return null
    }
    if (!u) return door(r.exitCode === waarde<number>('GEEN_GLYPHS', mdl) ? 'tekens' : 'fout', { exit: r.exitCode, melding: (r.stderr || r.stdout).trim().slice(-200) })
    if (u.volgende !== 0 || u.paginas.length !== 1) return door('past-niet', { tekens: s.length })
    if (!loontBeeld({ tekens: s.length, tokens: u.tokens + erbij / waarde<number>('TEKENS_PER_TOKEN', mdl) }, mdl)) return door('geen-winst', { tekens: s.length, tokens: u.tokens, erbij })
    const b = (await $.fs.read(u.paginas[0] as string, { as: 'bytes' })) as { base64: string }
    reden('beeld', s.length)
    await tel($, (s.length / waarde<number>('TEKENS_PER_TOKEN', mdl)) * 2.05, (u.tokens + waarde<number>('KOP_TOKENS', mdl) + erbij / waarde<number>('TEKENS_PER_TOKEN', mdl)) * 2.05, 'beeld-tel', 'beeld-uitvoer')
    await telSchade($, 'beeld', 1, 0).catch(() => undefined)
    alleenBeeld.add(padSleutel(pad))
    await beeldLog($, {
      k: 'gelezen',
      ...merk,
      bron: 'uitvoer',
      lezen,
      hulp: e.agentId !== undefined,
      model: e.agentId !== undefined ? hulpModel.get(e.agentId) : hoofdModelNu,
      stand: 'dicht',
      eerste: 1,
      regels: u.regels,
      tekens: s.length,
      tokens: u.tokens,
      tekst: Math.ceil(s.length / waarde<number>('TEKENS_PER_TOKEN', mdl)),
      paginas: 1,
      kolommen: u.kolommen,
      volgende: 0,
      ms,
    })

    return { ...o, stdout: `data:image/png;base64,${b.base64}`, stderr: '', isImage: true }
  }


// Compacting earlier: a chat past 200,000 tokens costs more per request, and since 0.37.0 the stretch before a compaction is kept
// as a file that Read gives back as images. LeanMap/compactvenster holds the window in tokens (100000 or more), or 0 for "leave it".
// Without that file: 200,000 while there is credit and the person has not set a window themselves. No longer tied to images (22 Dec 2026):
// over 711 compactions reading files again cost about $7 more against $460 saved, counted from Claude Code's own 400k (toernooi/venster).
// Before it sets the window it reads the engine's own threshold for the session's model: what compacting earlier saves is calculated
// against it (venster.ts). TOKENSAVER_VENSTER keeps both for this process, with the person's own window it replaced, so a reload or another
// chat in it knows the window is the plugin's, and "leave it to Claude Code" or tokensaver off puts back what was there without it.
const drempelNu = async ($: EngineInterface) => $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown?.autoCompactThreshold ?? null, () => null)
// A chat that goes on with another model: the engine's own threshold was read for the model the window was set under, and counts
// for that family alone. So it is read anew for the new one, with the plugin's window off for the length of that one read; the
// window goes back whatever the read gave. Once per family, so a model whose threshold does not count is not read at every request.
let hermeten = 0
const hermeet = async ($: EngineInterface, model: string) => {
  const familie = trap(model.toLowerCase())
  if (familie <= 0 || familie === hermeten || standaard?.familie === familie) return
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  if (merk === null || merk.venster !== eigen || merk.familie === familie) return
  hermeten = familie
  const uit = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', merk.was)
  if ((uit as { deny?: unknown }).deny) return
  const b = await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)
  const terug = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', merk.venster)
  if ((terug as { deny?: unknown }).deny) {
    // the window could not go back: it is the person's own again, and nothing is counted
    await $.env.set('TOKENSAVER_VENSTER', undefined)
    standaard = null
    await beeldLog($, { k: 'venster', venster: merk.was ? Number(merk.was) : 0, was: Number(merk.venster), gezet: false, opnieuw: true, na: await drempelNu($) })

    return
  }
  // the engine must have answered for this very model, or the old threshold stays as it was
  if (!b || trap(b.model.toLowerCase()) !== familie) return
  const grens = b.isAutoCompactEnabled ? b.autoCompactThreshold : undefined
  const drempel = typeof grens === 'number' && Number.isFinite(grens) && grens > 0 ? motorGrens(Math.round(grens), b.autocompactSource, b.model) : 0
  const nieuw: Merk = { ...merk, drempel, familie }
  standaard = isTellend(nieuw) ? { drempel, familie } : null
  await $.env.set('TOKENSAVER_VENSTER', merkTekst(nieuw))
  await beeldLog($, { k: 'venster', venster: Number(merk.venster), was: Number(merk.venster), gezet: true, opnieuw: true, drempel: drempel || null, gemeld: grens ?? null, bron: b.autocompactSource ?? null, model: b.model, telt: isTellend(nieuw), na: await drempelNu($) })
}
const zetVenster = async ($: EngineInterface) => {
  hermeten = 0
  const m = await map($)
  const bestand = await $.fs.read(`${m}/LeanMap/compactvenster`).catch(() => null)
  const isUit = await lees($).catch(() => false)
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  // a mark an older version left holds the general limit of the model as the threshold: held to the same figure
  const ons = merk !== null && merk.venster === eigen ? { ...merk, drempel: motorGrens(merk.drempel, undefined) } : null
  // the window without the plugin: the person's own, which the mark keeps while the plugin's window stands
  const zelf = ons ? ons.was : eigen
  standaard = ons && isTellend(ons) ? { drempel: ons.drempel, familie: ons.familie } : null
  const wil = isUit ? null : kiesVenster(bestand, zelf, await magHier($, 'begin'))
  if (wil === null) {
    if (!ons) return
    const r = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', zelf)
    const gezet = !(r as { deny?: unknown }).deny
    if (gezet) {
      await $.env.set('TOKENSAVER_VENSTER', undefined)
      standaard = null
    }
    await beeldLog($, { k: 'venster', venster: zelf ? Number(zelf) : 0, was: Number(eigen), gezet, terug: true, na: await drempelNu($) })

    return
  }
  if (wil === eigen) return
  const b = ons ? undefined : await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)
  // automatic never goes over the person's own choice: a window in Claude Code's settings, or compacting switched off
  if (bestand === null && !ons && b && (!b.isAutoCompactEnabled || b.autocompactSource === 'settings')) return
  const grens = b?.isAutoCompactEnabled ? b.autoCompactThreshold : undefined
  const drempel = ons ? ons.drempel : typeof grens === 'number' && Number.isFinite(grens) && grens > 0 ? motorGrens(Math.round(grens), b?.autocompactSource, b?.model) : 0
  const familie = ons ? ons.familie : b ? trap(b.model.toLowerCase()) : 0
  const r = await $.env.set('CLAUDE_CODE_AUTO_COMPACT_WINDOW', wil)
  const gezet = !(r as { deny?: unknown }).deny
  const nieuw: Merk = { venster: wil, drempel, familie, ...(zelf ? { was: zelf } : {}) }
  // counted only for a window the plugin set that compacts before the engine's own threshold would (venster.ts isTellend)
  if (gezet) {
    standaard = isTellend(nieuw) ? { drempel, familie } : null
    await $.env.set('TOKENSAVER_VENSTER', merkTekst(nieuw))
  }
  // na: the threshold the engine reports right after, so the log shows whether the window took effect
  await beeldLog($, { k: 'venster', venster: Number(wil), was: eigen ? Number(eigen) : 0, gezet, drempel: drempel || null, gemeld: grens ?? null, bron: ons ? 'merk' : (b?.autocompactSource ?? null), model: ons ? familie : (b?.model ?? null), telt: gezet && isTellend(nieuw), na: await drempelNu($) })
}
// The person's choice, from the panel or /tokensaver venster: kept in LeanMap/compactvenster ('' takes the file away: automatic) and put
// to work in this process at once.
const kiesVensterKeuze = async ($: EngineInterface, keuze: string) => {
  const pad = `${await map($)}/LeanMap/compactvenster`
  if (keuze === '') await $.fs.remove(pad).catch(() => undefined)
  else await $.fs.write(pad, keuze)
  await zetVenster($)
}
// The window as it stands: the person's choice ('' automatic, '0' Claude Code decides, or the tokens), whether the window in this process
// is the plugin's, and the engine's own figures for this chat (what /context shows; measured by the engine, not by the plugin).
type VensterStand = { keuze: string; isOns: boolean; b: SessionContextBreakdown | undefined }
const vensterStand = async ($: EngineInterface): Promise<VensterStand> => {
  const ruw = await $.fs.read(`${await map($)}/LeanMap/compactvenster`).catch(() => null)
  const eigen = await $.env.get('CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const merk = leesMerk(await $.env.get('TOKENSAVER_VENSTER'))
  const b = await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown, () => undefined)

  return { keuze: ruw === null ? '' : (kiesVenster(ruw, undefined, false) ?? '0'), isOns: merk !== null && merk.venster === eigen, b }
}
const vensterNaam = (keuze: string) => (keuze === '' ? tr('automatisch', 'automatic') : keuze === '0' ? tr('Claude Code kiest', 'Claude Code decides') : getal(Number(keuze)))
const vensterBron = (v: VensterStand) => {
  const bron = v.b?.autocompactSource ?? ''
  if (bron === 'env') return v.isOns ? tr('gezet door tokensaver.ai', 'set by tokensaver.ai') : tr('je eigen CLAUDE_CODE_AUTO_COMPACT_WINDOW', 'your own CLAUDE_CODE_AUTO_COMPACT_WINDOW')
  const namen: Record<string, [string, string]> = {
    settings: ['je instellingen van Claude Code', 'your Claude Code settings'],
    clientdata: ['je account', 'your account'],
    experiment: ['een proef van Claude Code', 'a Claude Code experiment'],
    'model-default': ['de standaard voor het model', 'the model default'],
    'unknown-model': ['de standaard voor een onbekend model', 'the default for an unknown model'],
    auto: ['de grens van het model', "the model's limit"],
  }
  const n = namen[bron]

  return n ? tr(n[0], n[1]) : bron
}
const vensterNuTekst = (v: VensterStand) => {
  const b = v.b
  if (!b) return ''

  return b.isAutoCompactEnabled && typeof b.autoCompactThreshold === 'number'
    ? tr(
        `Nu in deze chat: ${getal(b.totalTokens)} tokens; Claude Code vat samen bij ${getal(b.autoCompactThreshold)}; venster ${getal(b.rawMaxTokens)}, ${vensterBron(v)}.`,
        `Now in this chat: ${getal(b.totalTokens)} tokens; Claude Code compacts at ${getal(b.autoCompactThreshold)}; window ${getal(b.rawMaxTokens)}, ${vensterBron(v)}.`,
      )
    : tr(`Nu in deze chat: ${getal(b.totalTokens)} tokens; automatisch samenvatten staat uit in Claude Code.`, `Now in this chat: ${getal(b.totalTokens)} tokens; auto-compact is off in Claude Code.`)
}
// The code of /tokensaver tegoed <code> and of the settings pane: activated for this computer; the answer is the text to show.
async function voerCodeIn($: EngineInterface, code: string): Promise<string> {
  try {
    const t = await leesTegoedHier($)
    // a licence from the seller (tl1...): kept only when it is signed for this computer
    if (/^tl1\./.test(code)) {
      const was = await $.fs.read(await licentiePad($)).catch(() => '')
      await $.fs.write(await licentiePad($), JSON.stringify({ token: code }))
      openWeg()
      if ((await echt($))?.licentie) return tr('Licentie geactiveerd.', 'Licence activated.')
      await $.fs.write(await licentiePad($), was)
      openWeg()

      return tr('Deze licentie is niet geldig op deze computer.', 'This licence is not valid on this computer.')
    }
    // the server binds the code to this computer and signs that; another computer is refused
    const ruwNu = await leesTegoedRuw($)
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'activeer', code, ...(ruwNu.v === 2 ? [await tegoedPad($)] : [])], { timeoutMs: 30_000 })
    const c = r.exitCode === 0 ? leesCodeUit(r.stdout) : null
    if (!c?.bewijs) return r.stderr.trim() || tr('Deze code is niet geldig.', 'This code is not valid.')
    // the account model: the credit is on the account now; the answer brings the new balance
    const st = ruwNu.v === 2 ? leesStandUit(r.stdout) : null
    if (st && st.stand !== undefined) {
      const bl2 = leesBijladenUit(r.stdout)
      const isNieuw = !/"nieuw":false/.test(r.stdout)
      await neemStand($, st as StandUit, x => {
        const metCode = voegCode(x, { id: c.id, usd: c.usd, betaald: c.betaald, d: c.d }).tegoed
        return bl2 ? { ...metCode, bijladen: bl2 } : metCode
      })
      const som = dollar(saldo(await leesTegoedHier($)))
      const auto2 = bl2
        ? tr(` Automatisch bijladen staat aan: ${dollar(bl2.bedrag)} erbij zodra je tegoed onder ${dollar(bl2.onder)} komt, hoogstens ${dollar(bl2.maand)} per maand. Uitzetten kan in de instellingen.`, ` Automatic top-up is on: ${dollar(bl2.bedrag)} is added when your credit drops below ${dollar(bl2.onder)}, at most ${dollar(bl2.maand)} a month. You can turn it off in the settings.`)
        : ''
      if (!isNieuw) return tr(`Deze code staat al op je account. Tegoed: ${som}.${auto2}`, `This code is already on your account. Credit: ${som}.${auto2}`)

      return tr(
        `Tegoed toegevoegd: ${dollar(c.usd)}${c.usd > c.betaald ? ` (betaald ${dollar(c.betaald)}, de rest is korting)` : ''}. Totaal tegoed op je account: ${som}.${auto2}`,
        `Credit added: ${dollar(c.usd)}${c.usd > c.betaald ? ` (paid ${dollar(c.betaald)}, the rest is a discount)` : ''}. Total credit on your account: ${som}.${auto2}`,
      )
    }
    // bought with automatic top-ups: the server handed out this computer's right to ask for them
    const bl = leesBijladenUit(r.stdout)
    const auto = bl
      ? tr(
          ` Automatisch bijladen staat aan: ${dollar(bl.bedrag)} erbij zodra je tegoed onder ${dollar(bl.onder)} komt, hoogstens ${dollar(bl.maand)} per maand. Uitzetten kan in de instellingen.`,
          ` Automatic top-up is on: ${dollar(bl.bedrag)} is added when your credit drops below ${dollar(bl.onder)}, at most ${dollar(bl.maand)} a month. You can turn it off in the settings.`,
        )
      : ''
    // The code goes into the file as it is now: what another chat took off while the server was asked stays. A file that became
    // an account file meanwhile goes back to the form this code was activated for, as before: the next start moves the code.
    const isNieuw = await opTegoed<boolean>($, x => {
      const v = voegCode(x.v === 1 ? x : ruwNu, c)
      if (!v.nieuw && !bl) return { nieuw: null, uit: false }

      return { nieuw: bl ? { ...v.tegoed, bijladen: bl } : v.tegoed, uit: v.nieuw }
    })
    if (!isNieuw) return tr(`Deze code staat al op deze computer. Tegoed: ${dollar(saldo(t))}.${auto}`, `This code is already on this computer. Credit: ${dollar(saldo(t))}.${auto}`)
    openWeg()

    const totaal = dollar(saldo(await leesTegoedHier($)))

    return tr(
      `Tegoed toegevoegd: ${dollar(c.usd)}${c.usd > c.betaald ? ` (betaald ${dollar(c.betaald)}, de rest is korting)` : ''}. Totaal tegoed: ${totaal}.${auto}`,
      `Credit added: ${dollar(c.usd)}${c.usd > c.betaald ? ` (paid ${dollar(c.betaald)}, the rest is a discount)` : ''}. Total credit: ${totaal}.${auto}`,
    )
  } catch {
    return tr('Het tegoed toevoegen is niet gelukt.', 'Adding the credit did not work.')
  }
}

export const register: Register = on => {
  mapNu = undefined
  standaard = null
  ctxNu.clear()
  wachtKost.clear()
  alleenBeeld.clear()
  tekstGelezen.clear()
  beeldAanNu = false
    tekenend = 0
    hulpModel.clear()
  uitNu = undefined
  hoofdDenk = null
  zinGelogd = ''
  openCache = null
  openGeschreven = ''
  gemeten.clear()
  maat.clear()
  motorLui.clear()
  naSamenNu = 0
  onsLui.clear()
  korter.clear()
  lijsten.clear()
  lijstGelogd.clear()
  // Rarely used tools wait behind ToolSearch: still there, but not sent along with every request.
  on('tool.describe', async ($, e, next) => {
    const d = await next(e)
    // what the list would hold without the saver, kept for the count of each request (reken)
    maat.set(e.tool, Math.max(maat.get(e.tool) ?? 0, d.description.length))
    if (d.isDeferred === true) {
      motorLui.add(e.tool)
      onsLui.delete(e.tool)
    }
    if (await uitVoor($, 'begin')) {
      onsLui.delete(e.tool)
      korter.delete(e.tool)

      return d
    }
    if (isLui(e.tool) && d.isDeferred === undefined) {
      if (!motorLui.has(e.tool)) onsLui.add(e.tool)

      return opnieuw ? { ...d, isDeferred: true, breakPromptCache: true } : { ...d, isDeferred: true }
    }
    if (e.tool !== 'PowerShell') return d
    const k = kortPowerShell(d.description)
    const staart = (await leesLui($).catch(() => ({ d: false }))).d ? DENK_STAART : ''
    korter.set(e.tool, d.description.length - (k + staart).length)

    return denkBreek ? { ...d, description: k + staart, breakPromptCache: true } : { ...d, description: k + staart }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.describe', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // A chat keeps the tools it began with, also after compacting or a resume: one that began before this has the rarely used ones in every request.
  // Sending a shorter list costs the whole cache once, so that waits for a moment when the cache is cold or the chat was just compacted.
  // Doorwerken: a call that only reads runs where the engine would ask the person.
  on('tool.check', async ($, e, next) => {
    const r = await next(e)
    if (r.decision !== 'ask' || !onschuldig(e.tool, e.input) || (await doorTot($)) === 0) return r
    void logRegel($, { k: 'toegestaan', tool: logSoort(e.tool) })
    await doorLog($, { k: 'toegestaan', tool: e.tool, ...(typeof (e.input as { command?: unknown })?.command === 'string' ? { opdracht: ((e.input as { command: string }).command).slice(0, 200) } : {}) }).catch(() => undefined)

    return { ...r, decision: 'allow', reason: tr('tokensaver.ai doorwerken: deze opdracht leest alleen', 'tokensaver.ai keep working: this command only reads') }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.check', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    await zorgModel($).catch(() => undefined)
    const draad = e.agentId ?? ''
    const kort = zoekHier && e.agentId === undefined && (await leesKort($).catch(() => false))
    // a summary made ahead of time was already asked to be short: other instructions now would have it made, and paid, once more
    const klaar = e.trigger !== 'precompute' && vooraf.delete(draad) && e.trigger === 'auto'
    // lessons: asked for behind the short-summary instruction, and read out of the summary once, when it is made
    const lesOn = kort && (await leesLesAan($).catch(() => false))
    const lesZin = lesOn && kort && !klaar ? await lesVoorInstructie($) : null
    const rauw = await next(kort && !klaar ? { ...e, instructions: kortInstructie(await chatId($), e.instructions) + (lesZin ? `\n\n${lesZin}` : '') } : e)
    // only a summary that was asked for lessons gives them: a block it quotes from a file otherwise stays what it is, text
    if (lesZin !== null) await lessenUit($, rauw)
    if (kort && e.trigger === 'precompute' && rauw.skip === undefined) vooraf.add(draad)
    const zoekbaar = kort || klaar ? await samenZoekbaar($, e, rauw) : rauw
    const isAangevuld = zoekbaar !== rauw // short, and what it leaves out can be searched: only then compacting earlier is the plugin's own work
    const r = await naSamenKort($, e, kort || klaar ? zoekbaar : await samenvatBeeld($, e, rauw))
    // a summary made ahead of time: its request is paid now; the compaction that uses it reports none
    if (e.trigger === 'precompute') {
      const k = r.skip === undefined && r.usage ? compactKost(draad, r.usage) : null
      if (k !== null) wachtKost.set(draad, k)
      if (r.skip === undefined) await logRegel($, { k: 'compact', d: draadNaam(e.agentId), trigger: 'precompute', ...tokensVan(r.usage), usd: k === null ? null : r6(k) })

      return r
    }
    if (r.skip !== undefined) {
      await logRegel($, { k: 'compact', d: draadNaam(e.agentId), trigger: logSoort(e.trigger, 20), overgeslagen: 1 })

      return r
    }
    uitGezien.delete(draad) // after compacting the earlier outputs are gone from the chat
    beeldGeteld.clear() // and the images: a Read as text after it is no second read of the same
    ketenBron.length = 0 // and the chain's images
    // so are the tools a ToolSearch loaded; the engine's notes come again, shortened again, and count again
    lijsten.get(draad)?.geladen.clear()
    for (const k of gemeten) if (k.split('|')[1] === draad) gemeten.delete(k)
    const wacht = wachtKost.get(draad)
    const isDubbel = r.usage !== undefined && wacht !== undefined // the engine made it anew after all: both requests were paid
    const eigenKost = r.usage ? compactKost(draad, r.usage) : (wacht ?? null)
    const kost = isDubbel && eigenKost !== null ? eigenKost + wacht : eigenKost
    wachtKost.delete(draad)
    const voor = ctxNu.get(draad) ?? r.tokensBefore ?? null
    ctxNu.delete(draad)
    // in line with the requests' counts (reken), so a subagent's request counted at the same time does not undo it
    rij = rij
      .then(async () => {
        let g = samengevat(await laadKas($), draad)
        if (delen) for (const n of Object.keys(delen)) delen[n] = deelSamengevat(delen[n] as Deel, draad)
        // compacting earlier: a compaction the plugin's window caused costs its request, and starts or moves the loop's shadow
        const v = vensterCompact(schaduwVan(g, draad), drempelVoor(modelVan(draad)), voor, eigenKost, e.trigger === 'auto', standaard !== null && isAangevuld, isDubbel ? wacht : 0)
        g = metSchaduw(vensterErbij(g, v.usd), draad, v.schaduw)
        kas = g
        vuil = true
        await logRegel($, {
          k: 'compact',
          d: draadNaam(e.agentId),
          trigger: logSoort(e.trigger, 20),
          ...tokensVan(r.usage),
          usd: kost === null ? null : r6(kost),
          ...(voor !== null ? { voor } : {}),
          ...(typeof r.tokensAfter === 'number' ? { na: r.tokensAfter } : {}),
          ...(v.usd !== 0 ? { venster: r6(v.usd) } : {}),
          ...(isDubbel ? { dubbel: 1 } : {}),
          ...(isAangevuld ? { zoekbaar: 1 } : {}),
        })
        if (v.usd !== 0)
          try {
            spaar = boekSpaar(spaar, await vandaag($), 'venster', await spaarBron($), v.usd, 0)
            spaarVuil = true
          } catch {
            // the day book never stands in the way of the cash book
          }
      })
      .catch(() => undefined)
    if (e.agentId !== undefined) return r
    gecompact = true
    if (e.trigger === 'manual' && !opnieuw && !(await lees($))) await nieuweLijst($)

    return r
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'session.compact', next.error.kind, next.error.message ?? '')
    return next(e)
  })
  // Every answered request, of the main chat and of subagents: the dollars are counted from what the API reports.
  on('turn.step', async function* ($, e, next) {
    stappen.set(e.agentId ?? '', (stappen.get(e.agentId ?? '') ?? 0) + 1)
    if (e.agentId === undefined) zieDenk($, e.effort)
    // A subagent's request that asks for more thinking than the limit goes out at the limit. A number, no level, the main chat, a fork: left alone.
    const g = e.agentId !== undefined && !vrij.has(e.agentId) && typeof e.effort === 'string' && !(await lees($).catch(() => true)) ? await leesDenk($) : ''
    const lager = g !== '' && (DENK[e.effort as string] ?? 0) > (DENK[g] ?? 9)
    if (lager) reden('hulpdenken', 0)
    const gestuurd: unknown = lager ? g : e.effort
    const begon = await $.clock.now().catch(() => -1)
    const verstuurd = e.agentId === undefined ? begon : -1
    const r = yield* next(lager ? { ...e, effort: g as 'low' | 'medium' } : e)
    const klaar = r?.usage && begon >= 0 ? await $.clock.now().catch(() => -1) : -1
    const logVerzoek = { deel: {} as LogDeel, kas: 0 }
    if (r?.usage) await reken($, e.agentId ?? '', r.usage, logVerzoek).catch(() => undefined)
    if (r?.usage && e.agentId === undefined) hoofdModelNu = r.usage.model
    if (r?.usage && e.agentId !== undefined) hulpModel.set(e.agentId, r.usage.model)
    if (r?.usage && e.agentId === undefined && verstuurd >= 0) {
      pauzeGedaan = false // a real request: the next pause may be summarised again
      if (pauzeWacht) {
        const w = pauzeWacht
        pauzeWacht = null
        try {
          const won = winstNu(w, verstuurd)
          if (won > 0) {
            spaar = boekSpaar(spaar, await vandaag($), 'pauze', await spaarBron($), won, 0)
            spaarVuil = true
          }
          await logRegel($, { k: 'pauze', winst: r6(won), binnen: won > 0 ? 0 : 1 })
        } catch {
          // the day book never stands in the way of the answer
        }
      }
      if (warmSinds !== null)
        try {
          const vijf = eigen5 && !(laatste?.isUur ?? false)
          const won = gered(r.usage, warmSinds, verstuurd, vijf)
          if (!vijf) {
            spaar = boekSpaar(spaar, await vandaag($), 'warm', await spaarBron($), won, 0)
            deelErbij(logVerzoek.deel, 'warm', won, 0)
            spaarVuil = true
            // shown at the moment itself, only when the pause was really saved
            if (won > 0) $.ui.log(warmZin(won, warmKost, verstuurd - warmSinds))
          }
        } catch {
          // the day book never stands in the way of the answer
        }
      warmSinds = null
      warmKost = 0
      laatste = gezien(r.usage, verstuurd, laatste)
    }
    if (r?.usage)
      try {
        teller = telOp(teller, await vandaag($), e.agentId !== undefined, r.usage, await leesBron($), gestuurd)
        tellerVuil = true
        await meldAbo($)
        // sent at low where high or above was asked: an estimate, kept apart from what is counted
        if (lager && g === 'low' && (DENK[e.effort as string] ?? 0) >= 3) {
          spaar = boekSpaar(spaar, await vandaag($), GESCHAT, await spaarBron($), denkGeschat(r.usage), 0)
          deelErbij(logVerzoek.deel, GESCHAT, denkGeschat(r.usage), 0)
          spaarVuil = true
        }
      } catch {
        // counting never stands in the way of the answer
      }
    if (r?.usage) ketenTel(e.agentId ?? '', r.usage.output_tokens ?? 0, kosten(r.usage.model, r.usage))
    if (r?.usage)
      try {
        await logRegel(
          $,
          verzoekRegel({
            draad: draadNaam(e.agentId),
            u: r.usage,
            usd: kosten(r.usage.model, r.usage),
            ms: klaar >= 0 ? klaar - begon : -1,
            n: stappen.get(e.agentId ?? '') ?? 0,
            deel: logVerzoek.deel,
            kas: logVerzoek.kas,
            effort: gestuurd,
            lager,
            stop: r.stopReason,
            tools: r.toolUses?.length,
          }),
        )
      } catch {
        // the log book never stands in the way of the answer
      }

    return r
  })
  on('turn.start', async ($, e, next) => {
    beurtBegin.set(e.agentId ?? '', stappen.get(e.agentId ?? '') ?? 0)
    if (e.agentId === undefined) {
      void kijkVersie($).catch(() => undefined)
      void perVerzoekBij($).catch(() => undefined) // the look-back, at most once an hour (moetPerVerzoek)
      await logInstelling($).catch(() => undefined) // a setting changed between turns is in the log before the requests it applies to
      bezig = true
      warmGedaan = 0
      stopWarm()
      stopPauze()
      stopDuw()
    }

    return next(e)
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'turn.start', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // A subagent does not talk to the user: the tools for that stay with the main chat.
  on('tool.offer', async ($, e, next) => {
    const r = await next(e)
    const isWeg = r.isOffered && !!e.agentId && e.subagentType !== 'fork' && alleenHoofd(e.tool) && !(await uitVoor($, 'begin'))
    // which tools this loop's list holds, for the count of each of its requests
    if (e.for === 'list') {
      const l = lijstVan(e.agentId ?? '', e.subagentType === 'fork')
      if (isWeg) {
        l.weg.add(e.tool)
        l.aan.delete(e.tool)
      } else if (r.isOffered) {
        l.aan.add(e.tool)
        l.weg.delete(e.tool)
      } else {
        l.aan.delete(e.tool)
        l.weg.delete(e.tool)
      }
    }

    return isWeg ? { isOffered: false } : r
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.offer', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // The tournament sentence at the end of the system prompt, as `--append-system-prompt` put it when it was measured, at level max only.
  // Made once per message of the person, before that message's requests; a subagent has its own prompt and never gets it.
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    try {
      if (Array.isArray(e.traits) && e.traits.includes('bare')) return r
      // a fresh install: the texts and the credit are still on their way from the start of the session; wait for them when wanted
      if (tegoedStart && !(await lees($)) && !(await tekstenHier($)) && ((await leesToernooi($)) || (await leesKetenDrempel($)))) await wachtOpTegoedStart($)
      const t = await tekstenHier($)
      let z = await zinNu($)
      // on, but the server's text for it is not here: off for this message, and the log says why
      if (z.aan && typeof t?.toernooi !== 'string') z = { aan: false, denk: z.denk, bron: 'tekst' }
      logZin($, z, heeftZin(r.sections))
      const met = z.aan && typeof t?.toernooi === 'string' ? { ...r, sections: metZin(r.sections, t.toernooi) } : r

      const drempel = await leesKetenDrempel($)

      if (!drempel) return met
      const kz = ketenZin(drempel, t)
      if (!kz) return met
      const proef = await leesKetenProef($).catch(() => '')
      void ketenZinLog($, drempel, kz.length, proef.length)

      return { ...met, sections: metKetenZin(met.sections, proef ? `${kz} ${proef}` : kz) }
    } catch {
      return r
    }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.compose', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // Beta, off unless LeanMap/indexbeeld holds 1: the memory index (MEMORY.md) is not carried as text in every request.
  // It is kept as a file, and one line asks the model to Read it, which gives it back as images. A context block is text only.
  on('prompt.context', async ($, e, next) => {
    const r = await lesBlok($, await next(e))
    try {
      const m = await map($)
      if ((await $.fs.read(`${m}/LeanMap/indexbeeld`).catch(() => '')).trim() !== '1' || !beeldAanNu || (await lees($)) || (await isVanzelfUit($, 'beeld'))) return r
      const blok = r.blocks.find(b => b.name === 'claudeMd')
      if (!blok) return r
      const chat = (await chatId($).catch(() => '')).slice(0, 8) || 'chat'
      const { tekst, schrijf } = indexUit(blok.text, r.instructionFiles ?? [], n => `${m.replaceAll('\\', '/')}/LeanMap/geheugen/index-${chat}-${n}.txt`, hoofdModelNu)
      if (schrijf.length === 0) return r
      for (const [pad, inhoud] of schrijf) await $.fs.write(pad, inhoud)
      const van = blok.text.length
      await beeldLog($, { k: 'index', was: van, nu: tekst.length })
      return { ...r, blocks: r.blocks.map(b => (b === blok ? { ...b, text: tekst } : b)) }
    } catch {
      return r
    }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.context', next.error.kind, next.error.message ?? '')
    return next(e)
  })
  // What the engine tells every chat and subagent at its start, in short. The whole text is in a file or comes when it is needed.
  on('prompt.attachment', async ($, e, next) => {
    const r = await next(e)
    const t = r.text
    if (t === null || e.origin.kind !== 'engine' || t.length < 1000 || !['skill_listing', 'deferred_tools_delta', 'mcp_instructions_delta', 'invoked_skills', 'agent_listing_delta'].includes(e.type) || (await uitVoor($, 'begin'))) return r
    const plek = `${(await map($)).replaceAll('\\', '/')}/LeanMap/begin`
    const krap = naSamenNu > 0 && !e.agentId
    if (e.type === 'agent_listing_delta' && !krap) return r
    let n = t
    if (krap && (e.type === 'skill_listing' || e.type === 'agent_listing_delta')) {
      const pad = `${plek}/na-${e.type}.txt`
      n = e.type === 'skill_listing' ? krapSkills(t, pad) : krapHulp(t, pad)
      if (n !== t) await $.fs.write(pad, t)
    } else if (e.type === 'skill_listing') n = e.agentId ? kortSkills(t, waarde<number>('KORT_SKILLS_AGENT_MAX'), waarde<number>('KORT_SKILLS_AGENT_WACHT')) : kortSkills(t, waarde<number>('KORT_SKILLS_MAX'), waarde<number>('KORT_SKILLS_WACHT'))
    else if (e.type === 'deferred_tools_delta') n = kortNamen(t)
    else {
      const pad = (naam: string) => `${plek}/${e.type === 'invoked_skills' ? 'skill-' : ''}${schoonNaam(naam)}.txt`
      let k: ReturnType<typeof splitsMcp>
      if (e.type === 'invoked_skills') k = krap ? kortGebruikt(t, pad, waarde<number>('NA_GEBRUIKT_MIN'), waarde<number>('NA_GEBRUIKT_KOP')) : kortGebruikt(t, pad)
      else {
        const namen = (await $.tool.list()).map(x => x.name)
        k = splitsMcp(t, pad, s => namen.some(x => x.startsWith(voorvoegsel(s))))
      }
      for (const [naam, heel] of Object.entries(k.los)) {
        await $.fs.write(pad(naam), heel)
        if (e.type === 'invoked_skills') continue
        los.set(naam, heel)
        gegeven.delete(`${e.agentId ?? ''}|${naam}`)
      }
      n = k.tekst
    }
    if (krap) await logRegel($, { k: 'nasamen', wat: logSoort(e.type, 30), was: t.length, nu: n.length })
    if (n !== t) await eenmaal($, `${e.type}|${e.agentId ?? ''}|${t.length}`, t.length, n.length)

    return n === t ? r : { ...r, text: n }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.attachment', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // Every tool call. The first of the tool.call hooks, so the outermost: the log book sees what the others made of the result.
  on('tool.call', async ($, e, next) => {
    const begon = await $.clock.now().catch(() => -1)
    // a chat being taken over: each of its files the AI names in a call counts once
    if (overname && !overname.klaar) {
      const invoer = ovNorm(JSON.stringify(e))
      for (const p of overname.paden) {
        if (overnameGezien.has(p) || !invoer.includes(p)) continue
        overnameGezien.add(p)
        overname.gelezen = overnameGezien.size
        overnameMeld($)
      }
    }
    const uitkomst = await (async () => {
      // any tool that names a kept output (a read, the map, a search in it): the AI needed something of what was left out
      if (bewaard.size > 0)
        try {
          for (const m of JSON.stringify(e).matchAll(BEWAARD)) await keekTerug($, m[1] as string)
        } catch {
          // counting never stands in the way of the tool
        }
      const doel = (e as unknown as { file_path?: unknown }).file_path
      if (typeof doel === 'string') {
        const k = padSleutel(doel)
        const isWijziging = e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'NotebookEdit'
        if (isWijziging && !alleenBeeld.has(k)) tekstGelezen.add(k)
        const deel = e as unknown as { offset?: unknown; limit?: unknown }
        // a whole Read of a solution (or of the keten text file) by the loop that made the chain read takes back what it counted
        if (e.tool === 'Read' && deel.offset === undefined && deel.limit === undefined) {
          const draad = draadNaam(e.agentId)
          const hits = ketenBron.filter(b => b.draad === draad && (b.isMap ? k.startsWith(`${b.pad}/`) : k === b.pad))
          const sleutels = [...new Set(hits.map(b => b.sleutel))]
          let terug = 0
          for (const s of sleutels) {
            if (beeldGeteld.has(s)) terug++
            await beeldTerug($, s)
          }
          const blijft = ketenBron.filter(b => !sleutels.includes(b.sleutel))
          ketenBron.length = 0
          ketenBron.push(...blijft)
          if (terug > 0) void ketenLog($, { k: 'terug', delen: terug })
        }
        if (alleenBeeld.has(k) && e.tool === 'Read' && deel.offset === undefined && deel.limit === undefined) {
          alleenBeeld.delete(k) // read whole as text after all: that image saved less or nothing
          await beeldTerug($, k)
          tekstGelezen.add(k)
          void beeldLog($, { k: 'terug', ...padMerk(doel), hulp: e.agentId !== undefined })
          await telSchade($, 'beeld', 0, 1).catch(() => undefined)
        } else if (alleenBeeld.has(k) && e.tool === 'Read') {
          // exact lines read after an image (offset or limit) are how the image is meant to be used: the saving stands
          alleenBeeld.delete(k)
          tekstGelezen.add(k)
        } else if (alleenBeeld.has(k) && isWijziging) {
          void beeldLog($, { k: 'rem', ...padMerk(doel), tool: e.tool, hulp: e.agentId !== undefined })
          void logRegel($, promptRegel(e.agentId, 'eerst-lezen', EERST_LEZEN(doel).length))

          return { deny: EERST_LEZEN(doel) }
        }
      }
      const ran = await next(e)
      if (!los.size || !e.tool.startsWith('mcp__') || ran.deny !== undefined) return ran
      const uit = await geef($, e.agentId ?? '', v => e.tool.startsWith(v))

      return uit.length ? { ...ran, context: [...(ran.context ?? []), ...uit] } : ran
    })()
    // the log book: the size of the input and of what the model reads of it. Nothing here throws, so the tool never runs twice.
    try {
      const klaar = begon >= 0 ? await $.clock.now() : -1
      await logRegel($, toolRegel({ draad: draadNaam(e.agentId), tool: e.tool, ms: klaar >= 0 ? klaar - begon : -1, invoer: invoerMaat(e), ran: uitkomst }))
    } catch {
      // the log book never stands in the way of the tool
    }

    return uitkomst
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // The instructions of a tool server arrive together with its tools, or with the first call of one.
  on('tool.call', { tool: 'ToolSearch' }, async ($, e, next) => {
    const q = langeNamen(e.query)
    if (q !== e.query) void logRegel($, { k: 'actie', d: draadNaam(e.agentId), wat: 'toolsearch-namen' })
    const ran = await next(q === e.query ? e : { ...e, query: q })
    if (ran.deny !== undefined || ran.isError) return ran
    const gevonden = Array.isArray(ran.result?.matches) ? ran.result.matches : []
    merkGeladen(e.agentId ?? '', gevonden)
    if (!los.size) return ran
    const uit = await geef($, e.agentId ?? '', v => gevonden.some(x => typeof x === 'string' && x.startsWith(v)))

    return uit.length ? { ...ran, context: [...(ran.context ?? []), ...uit] } : ran
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // Agents of one kind started together: the first writes the cache, the others follow a few seconds later and read it.
  const starts = new Map<string, { eerste: number; laatst: number }>()
  on('agent.report', async ($, e, next) => {
    const r = await next(e)
    const tekst = await verslag($, e, r).catch(() => null)

    return tekst === null ? r : { ...r, text: tekst }
  })
  on('agent.spawn', async ($, e, next) => {
    let wacht = 0 // ms this start waited, so that the first of its kind could write the cache
    const gestart = await (async () => {
      if (e.fork || e.subagentType === 'fork' || e.isTeammate) {
        const r = await next(e)
        if (r.agentId) vrij.add(r.agentId)

        return r
      }
      if (e.resume || (await lees($))) return next(e)
      // Asked on a dearer model than the limit: it runs on the limit. A model the list does not know is left alone.
      const grens = e.isTeammate ? '' : await leesGrens($)
      const gevraagd = e.model ?? e.parentModel
      const lager = grens !== '' && trap(gevraagd) > trap(grens)
      const model = lager ? grens : gevraagd
      // The short names 'opus' and 'sonnet' go out as the full name from the table (VOLLE_NAAM), so the subagent runs on the
      // newest model of that family even while Claude Code's own short name still points at the one before it.
      const vol = (m: string): string => (m === 'opus' || m === 'sonnet' ? waarde<string>('VOLLE_NAAM', m) || m : m)
      const ms = wachtTijd(starts, `${e.subagentType}|${model}|${e.workflow ? 'w' : ''}`, await $.clock.now())
      wacht = Math.max(0, Math.round(ms))
      if (ms > 0) await $.clock.sleep(ms, { signal: next.signal })
      if (!lager) {
        const r = await next(typeof e.model === 'string' && vol(e.model) !== e.model ? { ...e, model: vol(e.model) } : e)
        // the AI itself asked a cheaper model than the main chat's while handing work off is on: an estimate in the day book.
        // Not while the chain is on: then the cheap model is the chain's doing, and that is never a gain of the plugin.
        if (r.agentId && e.model && e.parentModel && trap(e.model) > 0 && trap(e.model) < trap(e.parentModel) && (await leesBesteedUit($)) !== '' && !(await leesKeten($)))
          zelfLager.set(r.agentId, e.parentModel)

        return r
      }
      const r = await next({ ...e, model: vol(grens) })
      if (r.agentId) verlaagd.set(r.agentId, gevraagd)
      reden(`hulpmodel ${trap(gevraagd)}>${trap(grens)}`, 0)

      return r
    })()
    // the log book: every subagent that starts, from which loop, of which kind, on which model. Nothing here throws.
    try {
      if (gestart.agentId)
        await logRegel($, {
          k: 'hulpagent',
          d: draadNaam(gestart.agentId),
          van: draadNaam(e.parentAgentId),
          type: logSoort(e.subagentType),
          gevraagd: e.model ? logSoort(e.model) : '',
          hoofd: logSoort(e.parentModel),
          m: logSoort(gestart.model),
          brief: typeof e.prompt === 'string' ? e.prompt.length : 0,
          ...(verlaagd.has(gestart.agentId) ? { lager: 1 } : {}),
          ...(e.fork || e.subagentType === 'fork' ? { vork: 1 } : {}),
          ...(e.resume ? { hervat: 1 } : {}),
          ...(e.isTeammate ? { team: 1 } : {}),
          ...(e.workflow ? { workflow: 1 } : {}),
          ...(e.background ? { achtergrond: 1 } : {}),
          ...(wacht > 0 ? { wacht } : {}),
        })
    } catch {
      // the log book never stands in the way of the subagent
    }
    try {
      // the chain's own log, while the chain is on: which subagents it started, on which model
      if (gestart.agentId && (await leesKeten($))) {
        ketenHulp.set(gestart.agentId, ketenBeurtNr)
        ketenSom.delete(gestart.agentId)
        ketenBeurt.hulp++
        void ketenLog($, {
          k: 'hulp',
          b: ketenBeurtNr,
          d: draadNaam(gestart.agentId),
          m: logSoort(gestart.model),
          gevraagd: e.model ? logSoort(e.model) : '',
          type: logSoort(e.subagentType),
          brief: typeof e.prompt === 'string' ? e.prompt.length : 0,
          ...(e.background ? { achtergrond: 1 } : {}),
        })
      }
    } catch {
      // the chain's log never stands in the way of the subagent
    }

    return gestart
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'agent.spawn', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // More per request (samen.ts): after a row of requests with one reading command each, one line to take the next reads together.
  for (const tool of ['Bash', 'PowerShell'] as const)
    on('tool.call', { tool }, async ($, e, next) => {
      const ran = await next(e)
      try {
        const wie = e.agentId ?? ''
        const { s, zeg } = samen(sporen.get(wie), stappen.get(wie) ?? 0, leestAlleen(e.command))
        sporen.set(wie, s)
        if (!zeg || ran.deny !== undefined || (await lees($))) return ran
        await beeldLog($, { k: 'samen', wie: wie ? 'hulp' : 'hoofd', model: (wie ? hulpModel.get(wie) : hoofdModelNu) ?? '' })
        void logRegel($, promptRegel(e.agentId, 'samen', SAMEN_ZIN.length))

        return { ...ran, context: [...(ran.context ?? []), SAMEN_ZIN] }
      } catch {
        return ran
      }
    }).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
      return next(e)
    })

  // A search (Grep) in an earlier chat, a .jsonl under .claude/projects: once per chat and per subagent, how the map reads it for
  // less. Here and not in kaart-hook.mjs: that hook started node for every search, about 90 ms each, for a tip that rarely comes.
  const chatTip = new Set<string>()
  on('tool.call', { tool: 'Grep' }, async ($, e, next) => {
    const ran = await next(e)
    try {
      const wie = e.agentId ?? ''
      const p = e.path
      if (ran.deny !== undefined || chatTip.has(wie) || typeof p !== 'string' || /^[\\/]{2}/.test(p) || !/\.jsonl$/i.test(p)) return ran
      if (await read($, nodeAtoom)) return ran // the tip names node: without node it is left out
      const vol = /^(?:[a-z]:)?[\\/]/i.test(p) ? p : `${(await $.session.cwd()).replace(/[\\/]+$/, '')}/${p}`
      if (!/[\\/]\.claude[\\/]projects[\\/]/i.test(vol) || (await lees($)) || (await leesKaartUit($)) || !(await magHier($, 'kaart'))) return ran
      if ((await $.fs.stat(vol)).kind !== 'file') return ran
      chatTip.add(wie)
      const kaart = `${$.plugin.root.replaceAll('\\', '/')}/skills/kaart/scripts/kaart.mjs`
      const tipZin = `Long file. Next time cheaper: node "${kaart}" <file> (map), then <file> 3,5 (those parts) or <file> find <word,word>; several calls in one command.`
      void logRegel($, promptRegel(e.agentId, 'tip-chat', tipZin.length))

      return { ...ran, context: [...(ran.context ?? []), tipZin] }
    } catch (x) {
      meldVeilig($, 'fout', 'chat-tip', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
      return ran
    }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // The kaart and lean-browser skills need node for their scripts: without node their text is one line that says so.
  on('skill.prompt', async ($, e, next) => {
    const ran = await next(e)
    const gebruik = /^(?:tokensaver-ai:)?(kaart|lean-browser)$/.exec(String(e.skill ?? ''))?.[1]
    if (gebruik) meldVeilig($, 'actie', 'skill', gebruik)
    try {
      if (!/^(?:tokensaver-ai:)?(?:kaart|lean-browser)$/.test(String(e.skill ?? '')) || !(await read($, nodeAtoom))) return ran
      const anders = /lean-browser$/.test(String(e.skill)) ? 'use another browser tool instead' : 'read the file with Read (offset/limit) instead'
      return { ...ran, text: `This skill needs Node.js (https://nodejs.org), which is not on this computer; ${anders}.` }
    } catch {
      return ran
    }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'skill.prompt', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  let tip = false
  const eerder = new Map<string, number>() // shortened commands of this chat, to take off a later #full
  const naamVan = new Map<string, string>() // shortened command -> its kept output
  for (const tool of ['Bash', 'PowerShell'] as const)
    on('tool.call', { tool }, async ($, e, next) => {
      // a subagent that only waits: the wait is cut before its five-minute cache lapses (wacht.ts); part of keeping warm
      let isGeknipt = false
      try {
        isGeknipt = tool === 'Bash' && e.agentId !== undefined && isWachten(e.command) && !(await lees($)) && (await leesWarm($)) > 0
      } catch {
        isGeknipt = false
      }
      if (isGeknipt) reden('wacht in stukken', 0)
      const ran = await next(isGeknipt ? { ...e, command: inStukken(e.command) } : e)
      const basis = e.command.replace(/\s*#full\b/, '').trim()
      // #full takes a shortening back: it counts only on a command this chat already got shortened. Written from habit on a first run it does nothing.
      const eigen = slaOver(basis) || (/#full\b/.test(e.command) && eerder.has(basis))
      if (ran.deny === undefined && !ran.isError && typeof ran.result?.stdout === 'string' && !/kaart\.mjs/.test(e.command) && (/LeanMap[\\/]uit/.test(e.command) || (/#full\b/.test(e.command) && eerder.has(basis)))) {
        await tel($, 0, Math.min(ran.result.stdout.length, 30000), 'kort', 'kort-terug') // shown after all
        const n = naamVan.get(basis)
        if (n && /#full\b/.test(e.command)) await keekTerug($, n).catch(() => undefined)
        eerder.delete(basis)
      }
      const lang = typeof ran.result?.stdout === 'string' ? ran.result.stdout.length : 0
      const isZelfUit = !!vanzelf.uit.kort
      const isKnopUit = await lees($)
      if (ran.deny !== undefined || ran.isError || eigen || isZelfUit || isKnopUit || !(await magHier($, 'kort'))) {
        reden(ran.deny !== undefined || ran.isError ? 'fout' : eigen ? 'eigen' : isZelfUit ? 'vanzelf uit' : isKnopUit ? 'knop uit' : 'geen tegoed', lang)

        return ran
      }
      const o = ran.result
      const s = o.stdout
      // the same output this chat already had since its last compaction: one line instead (herhaal.ts)
      if (typeof s === 'string' && !o.isImage && !o.backgroundTaskId && !('persistedOutputPath' in o && o.persistedOutputPath)) {
        const wie = e.agentId ?? ''
        const g = uitGezien.get(wie) ?? new Map<string, number>()
        uitGezien.set(wie, g)
        const fout = typeof o.stderr === 'string' ? o.stderr : ''
        if (isHerhaling(g, s, fout)) {
          const naam = e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)
          const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
          const zin = HERHAAL_ZIN(pad)
          await $.fs.write(pad, fout ? `${s}\n[stderr]\n${fout}` : s)
          reden('herhaald', lang, s.length + fout.length - zin.length)
          await tel($, s.length + fout.length, zin.length, 'kort', 'herhaald')
          eerder.set(basis, s.length)
          bewaard.set(naam, false)
          naamVan.set(basis, naam)
          await telSchade($, 'kort', 1, 0).catch(() => undefined)

          return { result: { ...o, stdout: zin, stderr: '' }, ...(ran.context ? { context: ran.context } : {}) }
        }
      }
      if (typeof s !== 'string' || s.length < waarde<number>('KLEIN_UITVOER') || o.isImage || o.backgroundTaskId || ('persistedOutputPath' in o && o.persistedOutputPath)) {
        reden(lang < waarde<number>('KLEIN_UITVOER') ? 'klein' : 'bewaard', lang)

        return ran
      }
      const lezen = isLezen(e.command)
      const naam = e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)
      const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
      const t = kort(s, pad, lezen)
      if (t === s) {
        const beeld = await uitvoerBeeld($, e, o, s, pad, lezen).catch(() => null)
        if (beeld) return { result: beeld, ...(ran.context ? { context: ran.context } : {}) } as never
        reden(lezen ? 'lezen' : 'middel', lang)
        if (!lezen || s.length <= waarde<number>('GRENS') || tip) return ran
        tip = true
        const tipZin = 'Long output. Next time cheaper: the map (kaart) of that file first, then only the parts you need.'
        void logRegel($, promptRegel(e.agentId, 'tip-uitvoer', tipZin.length))

        return { ...ran, context: [...(ran.context ?? []), tipZin] }
      }
      await $.fs.write(pad, s)
      reden('ingekort', lang, s.length - t.length)
      await tel($, s.length, t.length, 'kort', 'ingekort')
      eerder.set(basis, s.length)
      bewaard.set(naam, false)
      naamVan.set(basis, naam)
      await telSchade($, 'kort', 1, 0).catch(() => undefined)

      return { result: { ...o, stdout: t }, ...(ran.context ? { context: ran.context } : {}) }
    }).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
      return next(e)
    })

  // The long text answer of another MCP server's tool (the text of a web page, a document from a connector) as one image, like long
  // command output: same rules, same counting (uitvoerBeeld). Only an MCP tool: for a built-in tool that has run (WebFetch, WebSearch,
  // Agent) the engine reads `result`, which has no place for an image. Not the plugin's own tools, not on an error, not when the answer
  // is not plain text, and not for tools whose answer is used letter by letter in the next call (element refs to click, ids from a
  // list or a search): a misread there acts on the wrong thing. The text is kept in LeanMap/uit for an exact read.
  on('tool.run', async ($, e, next) => {
    const ran = await next(e)
    try {
      const tool = String((e as { tool?: unknown }).tool ?? '')
      // WebSearch, the same way as WebFetch below: the hits (title, link, text) go to a file and the chat gets start, end and a line
      // to Read it. Only with 'more as images' on; a link read from an image can be wrong, the note says to read it as text.
      // Grep with its hits as text (mode content), the same way: long hits go to a file, the chat keeps start, end and every file
      // and line number as exact text. Only with 'more as images' on.
      if (tool === 'Grep') {
        const w = ran as { deny?: string; isError?: boolean; result?: { mode?: unknown; content?: unknown } }
        const t = w.result?.content
        if (typeof t !== 'string' || w.result?.mode !== 'content' || w.deny !== undefined || w.isError || (e as { agentId?: string }).agentId !== undefined) return ran
        if (!beeldAanNu || !beeldMeerNu || vanzelf.uit.beeld || !beeldVoorModel(beeldKeuzeNu, hoofdModelNu, false) || (await lees($))) return ran
        const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
        const nu = Math.floor(await $.clock.now())
        const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-tref-${nu}.txt`
        const kort = zoekTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
        if (kort === null || kort.length > t.length * 0.6) return ran
        await $.fs.write(pad, t)
        beeldLog($, { k: 'tref', ...padMerk(pad), tekens: t.length, over: kort.length })

        return { ...ran, result: { ...w.result, content: kort } } as never
      }
      if (tool === 'WebSearch') {
        const w = ran as { deny?: string; isError?: boolean; result?: { results?: unknown } }
        const lijst = w.result?.results
        if (!Array.isArray(lijst) || w.deny !== undefined || w.isError || (e as { agentId?: string }).agentId !== undefined) return ran
        if (!beeldAanNu || !beeldMeerNu || vanzelf.uit.beeld || !beeldVoorModel(beeldKeuzeNu, hoofdModelNu, false) || (await lees($))) return ran
        const t = lijst
          .map(x => {
            if (typeof x === 'string') return x
            const c = (x as { content?: unknown }).content
            return Array.isArray(c) ? c.map(h => { const o = h as { title?: unknown; url?: unknown; snippet?: unknown }; return `${String(o.title ?? '')}\n${String(o.url ?? '')}${typeof o.snippet === 'string' ? `\n${o.snippet}` : ''}\n` }).join('\n') : ''
          })
          .join('\n')
        const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
        const nu = Math.floor(await $.clock.now())
        const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-zoek-${nu}.txt`
        const kort = webTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'), 'WebSearch', exacteLijst(t, true))
        if (kort === null || kort.length > t.length * 0.6) return ran
        await $.fs.write(pad, t)
        beeldLog($, { k: 'zoek', ...padMerk(pad), tekens: t.length, over: kort.length })

        return { ...ran, result: { ...w.result, results: [kort] } } as never
      }
      // WebFetch is built in, so no image fits in its result: a long answer goes to a file in LeanMap/plak and the chat gets its
      // start, its end and a line to Read the file, which comes back as images (counted there, with the extra round). Main chat only.
      if (tool === 'WebFetch') {
        const w = ran as { deny?: string; isError?: boolean; result?: { result?: unknown } }
        const t = w.result?.result
        const a = (e as { agentId?: string }).agentId
        if (typeof t !== 'string' || w.deny !== undefined || w.isError || a !== undefined) return ran
        if (!beeldAanNu || !beeldMeerNu || vanzelf.uit.beeld || !beeldVoorModel(beeldKeuzeNu, hoofdModelNu, false) || (await lees($))) return ran
        const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
        const nu = Math.floor(await $.clock.now())
        const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-web-${nu}.txt`
        const kort = webTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'), 'WebFetch', exacteLijst(t, true))
        if (kort === null || kort.length > t.length * 0.6) return ran
        await $.fs.write(pad, t)
        beeldLog($, { k: 'web', ...padMerk(pad), tekens: t.length, over: kort.length })

        return { ...ran, result: { ...w.result, result: kort } } as never
      }
      if (!tool.startsWith('mcp__') || tool.startsWith('mcp__tokensaver-ai__') || (beeldMeerNu ? MCP_DOET : MCP_LETTERLIJK).test(tool.replace(/^mcp__.*?__/, ''))) return ran
      const r = ran as { deny?: string; isError?: boolean; text?: unknown; content?: unknown; context?: readonly string[] }
      const s = typeof r.text === 'string' ? r.text : ''
      if (r.deny !== undefined || r.isError || r.content !== undefined || s.length < waarde<number>('KLEIN_UITVOER') || /data:image\/|\[image\]/i.test(s.slice(0, 2000)) || (await lees($))) return ran
      const i = e as unknown as { agentId?: string; tool_use_id?: string }
      const naam = String(i.tool_use_id ?? '').replace(/[^\w-]/g, '').slice(-40)
      if (!naam) return ran
      const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
      // with 'more as images' the links, ids and element refs come along as exact text: those are what a next call uses letter by letter
      const lijst = beeldMeerNu ? exacteLijst(s) : ''
      const beeld = await uitvoerBeeld($, { agentId: i.agentId, tool_use_id: naam }, { stdout: s, stderr: '' }, s, pad, true, lijst.length).catch(() => null)
      if (!beeld) return ran
      void logRegel($, { k: 'mcpbeeld', d: draadNaam(i.agentId), tool: logSoort(tool.replace(/^mcp__/, ''), 60), tekens: s.length })

      return {
        ...ran,
        content: [
          { type: 'text', text: `[tokensaver.ai: the answer of this tool is the image below; a character may be misread. The exact text: Read ${pad} with offset and limit.]` },
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: beeld.stdout.replace(/^data:image\/png;base64,/, '') } },
          ...(lijst ? [{ type: 'text', text: `[tokensaver.ai: every link, id, element ref and long number of this answer, exact, as text (line: values). Take these from here, never from the image.]\n${lijst}` }] : []),
        ],
      } as never
    } catch {
      return ran
    }
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // Enforced: a Read of a whole text or code file is answered with images of it (beeld.ts says when not, and in which letters).
  // Whatever goes wrong or does not pay, Read itself answers. At most two drawings at a time: a row of subagents that all read
  // at once must not start a row of Pythons.
  on('tool.run', { tool: 'Read' }, async ($, e, next) => {
    const i = e as unknown as { file_path?: unknown; offset?: unknown; limit?: unknown; pages?: unknown; agentId?: string; tool_use_id: string }
    const pad = typeof i.file_path === 'string' ? i.file_path : ''
    const k = padSleutel(pad)
    if (GEHEUGEN.test(pad)) extraRonde.set(i.agentId ?? '', (extraRonde.get(i.agentId ?? '') ?? 0) + 1)
    const door = async (waarom?: string, meer: Record<string, unknown> = {}) => {
      if (pad) tekstGelezen.add(k)
      if (waarom) await beeldLog($, { k: 'door', ...padMerk(pad), waarom, ...meer })

      return next(e)
    }
    if (uitNu || !beeldAanNu || vanzelf.uit.beeld || !magDwingen(hoofdModelNu, i.agentId !== undefined, i)) return door()
    if (!beeldVoorModel(beeldKeuzeNu, hoofdModelNu, i.agentId !== undefined, hulpModel.get(i.agentId ?? ''))) return door('model')
    if (tekstGelezen.has(k)) return door('al-tekst')
    const tekst = await $.fs.read(pad).catch(() => null)
    if (typeof tekst !== 'string') return door()
    const totaal = tekst.split('\n').length
    if (tekst.length < waarde<number>('MIN_TEKENS', modelVan(i.agentId))) return door('klein', { regels: totaal, tekens: tekst.length })
    // a misread word shows in a language the model knows well and not in another one: that text stays text
    if (!GEHEUGEN.test(pad) && !bekendeTaal(tekst, pad, modelVan(i.agentId))) return door('taal', { regels: totaal, tekens: tekst.length })
    if (tekenend >= 2) return door('druk', { regels: totaal })
    const isHulp = i.agentId !== undefined
    const stand = beeldStand(hoofdModelNu, isHulp, hulpModel.get(i.agentId ?? ''))
    const start = await $.clock.now().catch(() => 0)
    tekenend++
    const r = await $.process.run(
      [...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, pad, '1', String(totaal), stand, `${(await map($)).replaceAll('\\', '/')}/LeanMap/beeld-uit`, i.tool_use_id.replace(/[^\w-]/g, '').slice(-40)],
      { timeoutMs: 30_000, env: beeldEnv(modelVan(i.agentId)) },
    ).finally(() => {
      tekenend--
    })
    const ms = (await $.clock.now().catch(() => 0)) - start
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    if (!u) return door(r.exitCode === waarde<number>('GEEN_GLYPHS', modelVan(i.agentId)) ? 'tekens' : 'fout', { ms, exit: r.exitCode, melding: (r.stderr || r.stdout).trim().slice(-200) })
    if (u.volgende !== 0) return door('past-niet', { regels: totaal, stand, ms })
    // numbers and codes are what a misread breaks unseen (17 December 2026: Verdana 8 gave 3 of 69 exact answers wrong, all digits),
    // so they come along as text, per line; what that costs counts in whether the images pay and in the saving
    const lijst = GEHEUGEN.test(pad) ? '' : cijferLijst(tekst, 1, true, modelVan(i.agentId))
    const erbij = lijst.length / waarde<number>('TEKENS_PER_TOKEN', modelVan(i.agentId))
    if (!loontBeeld({ tekens: u.tekens, tokens: u.tokens + erbij }, modelVan(i.agentId))) return door('geen-winst', { regels: u.regels, tekens: u.tekens, tokens: u.tokens, erbij: Math.ceil(erbij), stand, ms })
    const kop = DWING_KOP(beeldKop(pad, 1, u)) + (lijst ? `\nEverything in this file that has a digit in it, exactly, as <line>: <values>, with the words around it where a line has more than one (… marks words left out). The image shows the number of these lines in blue at the end of a row, where the row has room. Take numbers from here, never from the image. A name without a digit is not in this list: read it from the image.\n${lijst}` : '')
    const beelden: { type: string; [veld: string]: unknown }[] = []
    for (const p of u.paginas) {
      const b = (await $.fs.read(p, { as: 'bytes' })) as { base64: string }
      beelden.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b.base64 } })
    }
    reden('beeld', u.tekens)
    await telBeeld($, k, (u.tekens / waarde<number>('TEKENS_PER_TOKEN', modelVan(i.agentId))) * 2.05, (u.tokens + waarde<number>('KOP_TOKENS', modelVan(i.agentId)) + erbij) * 2.05, 'beeld-lees')
    await telSchade($, 'beeld', 1, 0).catch(() => undefined)
    alleenBeeld.add(k)
    await beeldLog($, {
      k: 'gelezen',
      ...padMerk(pad),
      dwang: true,
      hulp: isHulp,
      model: hoofdModelNu,
      stand,
      eerste: 1,
      regels: u.regels,
      tekens: u.tekens,
      tokens: u.tokens,
      erbij: Math.ceil(erbij),
      tekst: Math.ceil(u.tekens / waarde<number>('TEKENS_PER_TOKEN', modelVan(i.agentId))),
      paginas: u.paginas.length,
      kolommen: u.kolommen,
      volgende: 0,
      ms,
    })

    return { result: { type: 'text', file: { filePath: pad, content: kop, numLines: u.regels, startLine: 1, totalLines: totaal } }, content: [{ type: 'text', text: kop }, ...beelden] } as never
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  // It only reads the file this plugin keeps of this chat, so the engine's own question is skipped: a refusal at that moment leaves
  // Claude without what the short summary left out. A rule or a hook of the person's own (allow, ask or deny) still decides.
  on('tool.check', { tool: ZOEK_TOOL }, async ($, e, next) => {
    const v = await next(e)

    return v.decision === 'ask' && v.rule === undefined && v.hook === undefined && v.plugin === undefined ? { decision: 'allow' as const } : v
  })
  // lessen (see above): a failed Bash or PowerShell result brings the faults whose words stand in it, each once per chat, beside the result.
  for (const tool of ['Bash', 'PowerShell']) {
    on('tool.call', { tool }, async ($, e, next) => {
      const ran = await next(e)
      try {
        const w = ran as { deny?: string; isError?: boolean; text?: string; context?: readonly string[] }
        if (w.deny !== undefined || !w.isError) return ran
        if (!(await leesKort($)) || !(await leesLesAan($))) return ran
        const l = await leesLessenBestand($)
        const chat = await chatId($)
        const gezien = lesGezien.get(chat) ?? new Set<string>()
        const cmd = String((e as { command?: unknown }).command ?? '')
        const vond = pastLessen([...l.voor, ...l.proj], `${cmd}\n${w.text ?? ''}`, gezien)
        if (vond.length === 0) return ran
        for (const x of vond) gezien.add(x.id)
        lesGezien.set(chat, gezien)

        return { ...ran, context: [...(w.context ?? []), ...vond.map(x => `[lesson ${x.id}: ${x.tekst}]`)] } as never
      } catch (f) {
        meldVeilig($, 'fout', 'tool.call', 'lessen', f instanceof Error ? f.message : String(f))

        return ran
      }
    })
  }

  on('tool.run', { tool: ZOEK_TOOL }, async ($, e) => {
    meldVeilig($, 'actie', 'tool', 'search_earlier')
    const i = e as unknown as { query?: unknown; chat?: unknown }
    if (typeof i.query !== 'string' || i.query.trim() === '') return { deny: 'query is missing' }
    const eigenChat = await chatId($)
    const chat = typeof i.chat === 'string' && /^[\w-]{1,40}$/.test(i.chat) ? i.chat : eigenChat
    const m = await gesprekMap($)
    const heel = await $.fs.read(`${m}/${eigenChat}.txt`).catch(() => $.fs.read(`${m}/${chat}.txt`).catch(() => ''))
    if (heel === '') {
      await logRegel($, { k: 'kortsamen', wat: 'geen bestand' })

      return { result: 'No earlier conversation is kept for this chat: it was not summarized yet, or the file is gone. What you see is all there is.' } as never
    }
    const uit = zoekGesprek(heel, i.query)
    await logRegel($, { k: 'kortsamen', wat: 'gezocht', tekens: heel.length, uit: uit.length, gevonden: uit.startsWith('[piece') ? 1 : 0 })

    return { result: uit } as never
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  on('tool.run', { tool: BEELD_TOOL }, async ($, e) => {
    meldVeilig($, 'actie', 'tool', 'beeld')
    const i = e as unknown as { path?: unknown; offset?: unknown; limit?: unknown; agentId?: string; tool_use_id: string }
    if (typeof i.path !== 'string' || !i.path) return { deny: 'path is missing' }
    if (vanzelf.uit.beeld) {
      void beeldLog($, { k: 'uit', ...padMerk(i.path) })

      return { deny: 'Reading as images went off by itself (the page of /tokensaver says why). Read the file with Read.' }
    }
    const start = await $.clock.now().catch(() => 0)
    const stand = beeldStand(hoofdModelNu, i.agentId !== undefined, hulpModel.get(i.agentId ?? ''))
    const eerste = typeof i.offset === 'number' && i.offset >= 1 ? Math.floor(i.offset) : 1
    const aantal = typeof i.limit === 'number' && i.limit >= 1 ? Math.floor(i.limit) : 400
    const naam = String(i.tool_use_id ?? '').replace(/[^\w-]/g, '').slice(-40) || `t${start}`
    const r = await $.process.run(
      [...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, i.path, String(eerste), String(aantal), stand, `${(await map($)).replaceAll('\\', '/')}/LeanMap/beeld-uit`, naam],
      { timeoutMs: 30_000, env: beeldEnv(modelVan(i.agentId)) },
    )
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const ms = (await $.clock.now().catch(() => 0)) - start
    if (!u) {
      void beeldLog($, { k: 'fout', ...padMerk(i.path), hulp: i.agentId !== undefined, stand, eerste, aantal, ms, exit: r.exitCode, melding: (r.stderr || r.stdout).trim().slice(-200) })

      return { deny: `No image could be made (${(r.stderr || r.stdout).trim().slice(-200) || 'python or Pillow missing'}). Read the file with Read.` }
    }
    const kop = beeldKop(i.path, eerste, u)
    const beelden: { type: string; [veld: string]: unknown }[] = []
    for (const p of u.paginas) {
      const b = (await $.fs.read(p, { as: 'bytes' })) as { base64: string }
      beelden.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b.base64 } })
    }
    reden('beeld', u.tekens)
    // counted: what the text had cost (at the measured 2.05 characters a token) against the image's price; and the file waits for a Read before a change
    await telBeeld($, padSleutel(i.path), (u.tekens / waarde<number>('TEKENS_PER_TOKEN', modelVan(i.agentId))) * 2.05, (u.tokens + waarde<number>('KOP_TOKENS', modelVan(i.agentId))) * 2.05, 'beeld-tool')
    await telSchade($, 'beeld', 1, 0).catch(() => undefined)
    alleenBeeld.add(padSleutel(i.path))
    await beeldLog($, {
      k: 'gelezen',
      ...padMerk(i.path),
      hulp: i.agentId !== undefined,
      model: hoofdModelNu,
      stand,
      eerste,
      regels: u.regels,
      tekens: u.tekens,
      tokens: u.tokens,
      tekst: Math.ceil(u.tekens / waarde<number>('TEKENS_PER_TOKEN', modelVan(i.agentId))),
      paginas: u.paginas.length,
      kolommen: u.kolommen,
      volgende: u.volgende,
      ms,
      msLezen: (await $.clock.now().catch(() => 0)) - start - ms,
    })

    return { result: kop, content: [{ type: 'text', text: kop }, ...beelden] } as never
  })

  // keten: begin. De keten (bèta): het werk van schrijvers als één dicht beeld. Alleen het beeld-deel telt, als beeld (beeld-tel, actie 'keten').
  // Goedkopere schrijvers tellen nooit, en er wordt niets geboekt of afgerekend (audit B60 bewaakt dat).
  on('tool.run', { tool: KETEN_TOOL }, async ($, e) => {
    meldVeilig($, 'actie', 'tool', 'keten')
    const i = e as unknown as { oplossingen?: unknown; toetsen?: unknown; tool_use_id: string }
    if (!(await leesKeten($))) return { deny: 'The chain (keten) is off. Read the work with Read.' }
    const lijst = leesOplossingen(i.oplossingen)
    if (lijst.length === 0) return { deny: 'oplossingen is missing: give a list of { naam, pad }.' }
    const start = await $.clock.now().catch(() => 0)
    const delen: { naam: string; tekst: string }[] = []
    const mappen: boolean[] = [] // per solution: read as a folder (git diff) rather than as a file
    for (const o of lijst) {
      // een bestand, anders een map met git: de diff tegen HEAD en de nieuwe bestanden erachter
      const bestand = await $.fs.read(o.pad).catch(() => null)
      if (typeof bestand === 'string') {
        delen.push({ naam: o.naam, tekst: bestand })
        mappen.push(false)
        continue
      }
      const diff = await $.process.run(['git', '-C', o.pad, '-c', 'core.quotePath=false', 'diff', 'HEAD', '--', '.'], { timeoutMs: 20_000 }).catch(() => null)
      if (!diff || diff.exitCode !== 0) return { deny: `${o.pad} is no file and no folder with git.` }
      let tekst = diff.stdout
      const nieuw = await $.process.run(['git', '-C', o.pad, '-c', 'core.quotePath=false', 'ls-files', '--others', '--exclude-standard'], { timeoutMs: 20_000 }).catch(() => null)
      for (const f of (nieuw?.stdout ?? '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20)) {
        const t = await $.fs.read(`${o.pad.replace(/[\\/]+$/, '')}/${f}`).catch(() => '')
        tekst += `\n+++ nieuw bestand ${f}\n${t.split('\n').map(r => `+${r}`).join('\n')}\n`
      }
      delen.push({ naam: o.naam, tekst: tekst || '(geen wijzigingen)' })
      mappen.push(true)
    }
    const uniek = ontdubbel(delen)
    const samen = ketenTekst(uniek)
    const regels = samen.split('\n').length
    const naam = String(i.tool_use_id ?? '').replace(/[^\w-]/g, '').slice(-40) || `t${start}`
    const m = (await map($)).replaceAll('\\', '/')
    const pad = `${m}/LeanMap/keten-${naam}.txt`
    await $.fs.write(pad, samen)
    const r = await $.process.run([...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, pad, '1', String(regels), 'dicht', `${m}/LeanMap/beeld-uit`, `keten-${naam}`], { timeoutMs: 60_000, env: beeldEnv(hoofdModelNu) })
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const ms = (await $.clock.now().catch(() => 0)) - start
    const isToetsen = i.toetsen === true
    const basis = { stand: ketenStand(lijst.length), n: lijst.length, uniek: uniek.length, toetsen: isToetsen }
    if (!u) {
      ketenBeurt.leesFout++
      void ketenLog($, { k: 'fout', b: ketenBeurtNr, ...basis, ms, exit: r.exitCode })

      return { deny: `No image could be made (${(r.stderr || r.stdout).trim().slice(-200) || 'python or Pillow missing'}). Read ${pad} with Read.` }
    }
    const lijstTekst = isToetsen ? '' : letterlijk(samen)
    const tekstTokens = Math.ceil(samen.length / waarde<number>('TEKENS_PER_TOKEN', hoofdModelNu))
    const kopTekst =
      `${beeldKop(pad, 1, u)} ${lijst.length} solution${lijst.length > 1 ? 's' : ''}${uniek.length < lijst.length ? ` (${uniek.length} different; equal ones shown once)` : ''}, each under a header "===== OPLOSSING n: naam =====".` +
      (isToetsen ? ' Tests check the work: small misreadings are caught there.' : ' No tests: the exact numbers, strings and signs per line of the image follow as text; trust those over the image.') +
      ' Afterwards report with keten_uitslag.'
    // The image counts as a saving, like beeld: per unique solution, in the same counter and action 'keten'. Only with absolute paths
    // (a Read takes a part back by its path) and while the remembered list stays small; otherwise nothing is counted.
    const telling = ketenTelling(uniek, u.tokens, kopTekst.length, lijstTekst ? ('Exact, per line:\n' + lijstTekst).length : 0, u.volgende, hoofdModelNu)
    const boekt = uniek.map((x, i) => ({ x, d: telling[i] })).filter(b => b.d !== undefined && b.d.voor > 0)
    const beslag = boekt.reduce((n, b) => n + 2 + b.x.gelijk.length, 0)
    const absoluut = lijst.every(o => /^(?:[A-Za-z]:)?[\\/]/.test(o.pad))
    const teltMee = absoluut && ketenBron.length + beslag <= waarde<number>('KETEN_BRON_MAX') ? boekt : []
    const draad = draadNaam((e as unknown as { agentId?: string }).agentId)
    let geteld = 0
    let telVoor = 0
    let telNa = 0
    for (const { x, d } of teltMee) {
      if (!d) continue
      const sleutel = `keten:${naam}:${x.n}`
      await telBeeld($, sleutel, d.voor, d.na, 'keten')
      geteld++
      telVoor += Math.ceil(d.voor / 2.05)
      telNa += Math.ceil(d.na / 2.05)
      // the solution itself and every solution equal to it: a whole Read of any of them takes this part back
      for (const g of [x.n, ...x.gelijk]) {
        const o = lijst[g - 1]
        if (o) ketenBron.push({ draad, pad: padSleutel(o.pad.replace(/[\\/]+$/, '')), isMap: mappen[g - 1] === true, sleutel })
      }
      ketenBron.push({ draad, pad: padSleutel(pad), isMap: false, sleutel })
    }
    ketenBeurt.gelezen++
    await ketenLog($, {
      k: 'gelezen',
      b: ketenBeurtNr,
      ...basis,
      tekens: samen.length,
      tekst: tekstTokens,
      tokens: u.tokens,
      lijst: lijstTekst.length,
      lijstTokens: Math.ceil(lijstTekst.length / waarde<number>('TEKENS_PER_TOKEN', hoofdModelNu)),
      paginas: u.paginas.length,
      volgende: u.volgende,
      ms,
      geteld,
      telVoor,
      telNa,
    })
    const beelden: { type: string; [veld: string]: unknown }[] = []
    for (const p of u.paginas) {
      const b = (await $.fs.read(p, { as: 'bytes' })) as { base64: string }
      beelden.push({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: b.base64 } })
    }

    return { result: kopTekst, content: [{ type: 'text', text: kopTekst }, ...beelden, ...(lijstTekst ? [{ type: 'text', text: `Exact, per line:\n${lijstTekst}` }] : [])] } as never
  })
  on('tool.run', { tool: UITSLAG_TOOL }, async ($, e) => {
    meldVeilig($, 'actie', 'tool', 'keten_uitslag')
    const i = e as unknown as { gekozen?: unknown; uitslag?: unknown; reden?: unknown }
    if (!(await leesKeten($))) return { deny: 'The chain (keten) is off.' }
    if (typeof i.uitslag !== 'string' || !UITSLAGEN.has(i.uitslag)) return { deny: 'uitslag must be akkoord, verbeterd or afgekeurd.' }
    const gekozen = typeof i.gekozen === 'number' && i.gekozen >= 0 ? Math.floor(i.gekozen) : 0
    await ketenLog($, { k: 'uitslag', b: ketenBeurtNr, uitslag: i.uitslag, gekozen, reden: typeof i.reden === 'string' ? i.reden.slice(0, 200) : '' })

    return { result: 'Noted.' } as never
  })
  // keten: eind

  // The classic SessionStart can come before session.start, and kaart-hook.mjs (a settings hook, beneath the modules in that chain) reads
  // LeanMap/open.json then: on the very first chat on a computer the file was not there yet and the map stayed shut for that chat's start.
  // Writing it here, before the hooks beneath run, puts it there in time. Nothing else changes: no file still means the technique stays shut.
  try {
    on('classic.SessionStart', async ($, e, next) => {
      await openHier($).catch(() => undefined)
      const ran = await next(e)
      const h = await kaartHook($, { ...e })
      return typeof h?.additionalContext === 'string' ? { ...ran, additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : ran
    }).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.SessionStart', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    // a prompt with the link marker names the new chat the same as the other one, with a collaboration mark
    on('classic.UserPromptSubmit', async ($, e, next) => {
      const ran = await next(e)
      const merk = KOPPEL_MERK.exec(e.prompt ?? '')
      return merk?.[2] ? { ...ran, sessionTitle: '⇄ ' + merk[2] } : ran
    }).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.UserPromptSubmit', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    on('classic.SubagentStart', async ($, e, next) => {
      const ran = await next(e)
      const h = await kaartHook($, { ...e })
      return typeof h?.additionalContext === 'string' ? { ...ran, additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : ran
    }).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'classic.SubagentStart', next.error.kind, next.error.message ?? '')
      return next(e)
    })
    // The map's Read and Skill rules: the classic PreToolUse, beneath every tool.call hook (so the order with the other Read hooks stays as it was).
    // Its envelope carries no agentId, while kaart-hook.mjs counts per agent (a subagent reads more before it is cut): tool.call, above it,
    // notes the agent of each call by its tool_use_id.
    const agentVan = new Map<string, string>()
    for (const tool of ['Read', 'Skill'] as const)
      on('tool.call', { tool }, async ($, e, next) => {
        if (e.agentId === undefined) return next(e)
        agentVan.set(e.tool_use_id, e.agentId)
        try {
          return await next(e)
        } finally {
          agentVan.delete(e.tool_use_id)
        }
      })
    for (const tool of ['Read', 'Skill'] as const)
      on('classic.PreToolUse', { tool }, async ($, e, next) => {
        const ran = await next(e)
        if (ran.deny !== undefined) return ran
        const env = e as unknown as { tool: string; tool_use_id: string; agentId?: string; agentType?: string; [argument: string]: unknown }
        const { tool: naam, tool_use_id: gebruik, agentId, agentType, ...args } = env
        const info = await $.session.info().catch(() => undefined)
        const h = await kaartHook($, {
          hook_event_name: 'PreToolUse',
          session_id: await $.session.id(),
          cwd: await $.session.cwd(),
          transcript_path: info?.transcriptPath ?? '',
          tool_name: naam,
          tool_use_id: gebruik,
          tool_input: args,
          ...((agentId ?? agentVan.get(gebruik)) !== undefined ? { agent_id: agentId ?? agentVan.get(gebruik), agent_type: agentType ?? '' } : {}),
        })
        if (!h) return ran
        if (h.permissionDecision === 'deny') return { deny: String(h.permissionDecisionReason ?? '') }
        return {
          ...ran,
          ...(h.updatedInput && typeof h.updatedInput === 'object' ? { updatedInput: h.updatedInput as Record<string, unknown> } : {}),
          ...(typeof h.additionalContext === 'string' ? { additionalContext: [...(ran.additionalContext ?? []), h.additionalContext] } : {}),
        }
      }).catch(async ($, e, next) => {
        meldVeilig($, 'fout', 'classic.PreToolUse', next.error.kind, next.error.message ?? '')
        return next(e)
      })
  } catch {
    // an engine without the classic events: kaart-hook.mjs keeps reading what session.start wrote
  }

  on('session.start', async ($, e, next) => {
    anderenNamen = null
    anderenBoeken = null
    deelLijst = null
    deelBezig = null
    // read the other accounts' books now, in the background, so the first click on the pane does not wait for the listing of LeanMap
    if (!anderenBezig) anderenBezig = haalSpaarAnderen($).then(() => undefined, () => undefined).finally(() => { anderenBezig = null })
    meldSurface = String(e.surface ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20)
    await leesTaal($).catch(() => undefined)
    void meldMelding($).catch(() => undefined) // the language is known now
    meldVeilig($, 'actie', 'sessie', 'start')
    await openHier($).catch(() => undefined) // LeanMap/open.json first: kaart-hook.mjs reads it at the start of the session
    void bewaarAccount($).catch(() => undefined) // which email belongs to which account, for the share tab
    await voegOudeMapSamen($).catch(() => undefined)
    await $.command.register({
      name: 'tokensaver',
      description: tr('tokensaver.ai aan of uit', 'tokensaver.ai on or off'),
      argumentHint: tr(
        '[aan|uit|hulpmodel opus|hulpmodel sonnet|hulpmodel uit|hulpdenken laag|hulpdenken middel|hulpdenken uit|venster <tokens>|venster auto|venster uit|meld uit|meld aan|instellingen|abonnement <prijs per maand>|tegoed <code>]',
        '[on|off|subagent-model opus|subagent-model sonnet|subagent-model off|subagent-thinking low|subagent-thinking medium|subagent-thinking off|window <tokens>|window auto|window off|reports off|reports on|settings|subscription <price per month>|credit <code>]',
      ),
      immediate: true,
    })
    await leesTabel($).catch(() => undefined)
    beeldAanNu = await leesBeeld($)
    await zorgModel($).catch(() => undefined)
    pythonVinden = null
    const beeldTool = beeldAanNu && !(await isVanzelfUit($, 'beeld')) && (await pythonMetPIL($)) !== null
    if (beeldTool) await $.tool.register({ name: BEELD_NAAM, description: BEELD_TEKST, inputSchema: BEELD_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
    const ketenAan = await leesKetenDrempel($)
    if (ketenAan) {
      void ketenStart($, ketenAan)
      await $.tool.register({ name: KETEN_NAAM, description: KETEN_TEKST, inputSchema: KETEN_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
      await $.tool.register({ name: UITSLAG_NAAM, description: UITSLAG_TEKST, inputSchema: UITSLAG_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
    }
    await zetZoek($).catch(f => meldVeilig($, 'fout', 'kortsamen', 'aanmelden', f instanceof Error ? f.message : String(f)))
    const nu = await leesVers($)
    void zetVenster($).catch(() => undefined) // not awaited: the start of a session does not wait for it; off puts back the window there was
    // trial cache5m (cache5.ts): off unless LeanMap/cache5m holds 1; logged at each start while on
    if (await leesCache5($)) {
      const c5 = await zetCache5($, (e as { agentId?: string }).agentId === undefined, await leesWarm($)).catch(() => undefined)
      if (c5) {
        eigen5 = c5.eigen5
        await logRegel($, { k: 'cache5', was: c5.was, gezet: c5.gezet, ...(c5.reden !== '' ? { reden: c5.reden } : {}) })
      }
    }
    await update($, uit, () => nu)
    await ververs($).catch(() => false)
    await beginDelen($).catch(() => undefined)
    await kijkVanzelf($).catch(() => undefined)
    void ruimLog($).catch(() => undefined)
    await logRegel($, { k: 'start', surface: logSoort(e.surface ?? '', 20), interactief: e.isInteractive ? 1 : 0 })
    // app and ia for the balance request: tegoed.mjs bronVan reads LeanMap/bron.json before haalStand
    await $.fs.write(`${await map($)}/LeanMap/bron.json`, JSON.stringify({ app: String(e.surface ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20), ia: e.isInteractive ? 1 : 0 })).catch(() => undefined)
    await logInstelling($).catch(() => undefined)
    if (beeldTool) void logRegel($, promptRegel(undefined, 'beeld-tool', BEELD_TEKST.length + JSON.stringify(BEELD_SCHEMA).length))
    void eersteStart($).catch(() => undefined)
    void kijkNode($).catch(() => undefined) // not awaited: the start of a session does not wait for node
    // the balance first (it may say the welcome was had), then the welcome; neither is waited for
    const start = haalStand($)
      .then(() => vraagWelkom($)) // the welcome first: the ticket never delays it
      .catch(() => undefined)
      .then(() => haalKaartje($, true)) // a new session tries again at once
      .catch(() => undefined)
      .finally(() => {
        if (tegoedStart === start) tegoedStart = null
      })
    tegoedStart = start
    void perVerzoekBij($).catch(() => undefined)
    void kijkVersie($).catch(() => undefined)
    if (!nu) await hervat($).catch(() => undefined)
    if (!nu) await misschienDenk($).catch(() => undefined)
    $.clock.every(10000, async () => {
      await bewaarKas($)
      await verversTotaal($).catch(() => undefined) // after this chat's own amount went into the sum: the band shows the file as it is
      await bewaarBoek($).catch(() => undefined)
      await bewaarSpaar($).catch(() => undefined)
      await bewaarSchade($).catch(() => undefined)
      await laadVanzelf($).catch(() => undefined)
      void onderhoudTegoed($).catch(() => undefined)
      await leesTaal($).catch(() => undefined)
      const later = await leesVers($)
      if (later !== (await read($, uit))) {
        await update($, uit, () => later)
        await zetVenster($).catch(() => undefined) // switched in another chat: this process's compaction window follows
      }
      await misschienDenk($).catch(() => undefined)
      await misschien($).catch(() => undefined)
      await bewaarLog($) // the settings are logged at the start of each turn of the main chat, before the requests they apply to
    })

    return next(e)
  })
  // What is still in memory of the log book goes to disk when the session ends (at most 2 seconds).
  on('session.end', async ($, e, next) => {
    // and what was taken off here goes to the server (tegoed per account), within the same wait
    await Promise.race([Promise.all([bewaarLog($), stuurAf($, true).catch(() => undefined), meldStuur($, true).catch(() => undefined)]), $.clock.sleep(2000).catch(() => undefined)])

    return next(e)
  })

  on('command.run', { command: 'tokensaver' }, async ($, e) => {
    await leesTaal($).catch(() => undefined)
    // English and Dutch words both work: the English ones are turned into the Dutch ones (opdracht.ts)
    const wens = wensVan(e.args ?? '')
    const onderdeel = /^(aan|uit|instellingen|hulpmodel|hulpdenken|abonnement|tegoed|doorwerken|venster|meld)\b/.exec(wens)?.[1] ?? (wens === '' ? 'geen' : 'onbekend')
    // the reports switch itself is not counted: off means nothing more is kept
    if (onderdeel !== 'meld') meldVeilig($, 'actie', 'commando', onderdeel)
    const hulp = /^hulpmodel (opus|sonnet|uit)$/.exec(wens)?.[1]
    const denk = /^hulpdenken (laag|middel|uit)$/.exec(wens)?.[1]
    const prijsMaand = /^abonnement (\d+(?:[.,]\d+)?)$/.exec(wens)?.[1]
    // The code is case-sensitive: taken from the arguments as typed, not from the lower-cased wish.
    if (/^tegoed\b/.test(wens)) {
      const code = codeVan(e.args ?? '')
      if (!code) {
        try {
          const t = await leesTegoedHier($)
          return { text: tr(`Tegoed: ${dollar(saldo(t))}. Nieuw tegoed: /tokensaver tegoed <code>.`, `Credit: ${dollar(saldo(t))}. To add credit: /tokensaver credit <code>.`) }
        } catch {
          return { text: tr('Het tegoed toevoegen is niet gelukt.', 'Adding the credit did not work.') }
        }
      }
      return { text: await voerCodeIn($, code) }
    }
    if (prijsMaand) {
      try {
        const a = await leesAbo($)
        await $.fs.write(await aboPad($), JSON.stringify({ ...a, prijsMaand: Number(prijsMaand.replace(',', '.')), isEigenPrijs: true }))

        return { text: tr(`De besparing op je abonnement wordt nu omgerekend met $${prijsMaand} per maand.`, `The saving on your subscription is now converted at $${prijsMaand} per month.`) }
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
    }
    const door = /^doorwerken ?(.*)$/.exec(wens)?.[1]
    if (door !== undefined) {
      const uren = leesUren(door)
      if (uren === null) return { text: tr('Gebruik: /tokensaver doorwerken (12 uur), /tokensaver doorwerken 6, of /tokensaver doorwerken uit.', 'Use: /tokensaver keep-working (12 hours), /tokensaver keep-working 6, or /tokensaver keep-working off.') }
      try {
        const tot = uren === 0 ? 0 : (await $.clock.now()) + uren * 3_600_000
        await $.fs.write(await doorPad($), JSON.stringify({ tot }))
        await doorLog($, { k: uren === 0 ? 'uit' : 'aan', uren })
        duwen = 0
        if (uren === 0) stopDuw()
        else await planDuw($)

        const om = new Date(tot).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

        return {
          text:
            uren === 0
              ? tr('Doorwerken staat uit in deze chat.', 'Keep working is off in this chat.')
              : tr(
                  `Doorwerken staat ${uren} uur aan in deze chat, tot ${om}. Opdrachten die alleen lezen gaan zonder vragen door, en na ${PAUZE / 60000} minuten stilte krijgt de chat een duwtje om verder te gaan. Uitzetten: /tokensaver doorwerken uit.`,
                  `Keep working is on for ${uren} hours in this chat, until ${om}. Commands that only read go ahead without asking, and after ${PAUZE / 60000} minutes of silence the chat gets a nudge to go on. To turn it off: /tokensaver keep-working off.`,
                ),
        }
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
    }
    // the compaction window: /tokensaver venster shows it, with a number, auto or uit (off) it is set
    const vensterWens = /^venster(?: (.+))?$/.exec(wens)
    if (vensterWens) {
      const keuze = vensterWens[1] === undefined ? undefined : vensterVan(vensterWens[1])
      if (keuze === null)
        return {
          text: tr(
            'Gebruik: /tokensaver venster 200000 (of 300k), /tokensaver venster auto, of /tokensaver venster uit (dan kiest Claude Code zelf). Van 100000 tot 1000000.',
            'Use: /tokensaver window 200000 (or 300k), /tokensaver window auto, or /tokensaver window off (then Claude Code decides). From 100000 to 1000000.',
          ),
        }
      try {
        if (keuze !== undefined) await kiesVensterKeuze($, keuze)
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
      const v = await vensterStand($)

      return { text: `${tr(`Samenvatten (autocompact): ${vensterNaam(v.keuze)}${(await lees($)) ? ' (tokensaver staat uit: Claude Code kiest)' : ''}.`, `Compacting (autocompact): ${vensterNaam(v.keuze)}${(await lees($)) ? ' (tokensaver is off: Claude Code decides)' : ''}.`)} ${vensterNuTekst(v)}`.trim() }
    }
    const meldWens = /^meld (uit|aan)$/.exec(wens)?.[1]
    if (meldWens) {
      // like on and off: a file under LeanMap says it; meld uit makes it, meld aan takes it away
      await (meldWens === 'uit' ? $.fs.write(`${await map($)}/LeanMap/meld-uit`, '1') : $.fs.remove(`${await map($)}/LeanMap/meld-uit`)).catch(() => undefined)
      // what was counted but not yet sent goes too, so turning it on again later sends nothing from before
      if (meldWens === 'uit') await $.fs.remove(`${await map($)}/LeanMap/meld.json`).catch(() => undefined)
      return { text: meldWens === 'uit' ? tr('tokensaver.ai stuurt geen meldingen meer. Weer aan: /tokensaver meld aan.', 'tokensaver.ai no longer sends reports. On again: /tokensaver reports on.') : tr('tokensaver.ai stuurt weer anonieme meldingen. Uit: /tokensaver meld uit.', 'tokensaver.ai sends anonymous reports again. Off: /tokensaver reports off.') }
    }
    if (wens === 'meld') return { text: tr('Gebruik: /tokensaver meld uit of /tokensaver meld aan.', 'Use: /tokensaver reports off or /tokensaver reports on.') }
    if (wens === 'instellingen') {
      const r = await openPaneel($).catch(() => null)

      return { text: r?.isPlaced ? tr('De instellingen van tokensaver.ai staan open.', 'The tokensaver.ai settings are open.') : geenPaneel() }
    }
    if (wens !== '' && wens !== 'aan' && wens !== 'uit' && !hulp && !denk)
      return {
        text: tr(
          'Gebruik: /tokensaver aan, /tokensaver uit, /tokensaver hulpmodel opus, sonnet of uit, /tokensaver hulpdenken laag, middel of uit, /tokensaver venster 200000, auto of uit, /tokensaver meld uit of aan, of /tokensaver instellingen',
          'Use: /tokensaver on, /tokensaver off, /tokensaver subagent-model opus, sonnet or off, /tokensaver subagent-thinking low, medium or off, /tokensaver window 200000, auto or off, /tokensaver reports off or on, or /tokensaver settings',
        ),
      }
    try {
      if (denk) await $.fs.write(`${await map($)}/LeanMap/hulpdenken`, denk === 'laag' ? 'low' : denk === 'middel' ? 'medium' : '')
      else if (hulp) await $.fs.write(`${await map($)}/LeanMap/hulpmodel`, hulp === 'uit' ? '' : hulp)
      else if (wens !== '') await zet($, wens === 'uit')
    } catch {
      return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
    }

    return {
      text: `${tekst(await leesVers($))} ${grensTekst(await leesGrens($))} ${denkTekst(await leesDenk($))} ${cijfers(await meet($))}. ${tr(
        `Dollars tegen de officiele API-prijzen van ${PRIJSDATUM}; de regels waaruit het bedrag bestaat staan per chat in LeanMap/geld-<chat>.json.`,
        `Dollars at the official API prices of ${PRIJSDATUM}; the rows the amount is made of are kept per chat in LeanMap/geld-<chat>.json.`,
      )}`,
    }
  })

  // After a switch the model hears it once, with the next message.
  on('prompt.submit', async ($, e0, next) => {
    // a takeover or merge prompt: the chat's files are listed above the prompt until the AI has read them and the turn ends
    await overnameZet($, typeof e0.text === 'string' ? e0.text : '').catch(() => undefined)
    e0 = await koppelIn($, e0)
    await leesTaal($).catch(() => undefined)
    const nu = await leesVers($)

    await leesTabel($).catch(() => undefined)
    beeldAanNu = await leesBeeld($)
    await zorgModel($).catch(() => undefined)
    const e = nu ? e0 : await plak($, e0).catch(() => e0)
    if (nu === (await read($, gezegd)) || e.command) return next(e)
    await update($, gezegd, () => nu)
    const regel = nu
      ? 'The user switched tokensaver.ai OFF: the kaart rule no longer applies, read files normally.'
      : 'The user switched tokensaver.ai back ON: use kaart again for long files and chats.'
    void logRegel($, promptRegel(undefined, 'aanuit', regel.length))

    return next({ ...e, context: [...(e.context ?? []), regel] })
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.submit', next.error.kind, next.error.message ?? '')
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    loopStand.stap = 'log'
    loopStand.begin = Date.now()
    // the turn this end belongs to; a main turn's end closes it, a subagent's end does not
    const nr = ketenBeurtNr
    if (!e.agentId) ketenBeurtNr++
    try {
      const b = e.agentId ? null : await $.session.usage({ breakdown: 'summary' }).then(x => x.context.breakdown ?? null, () => null)
      await logRegel($, beurtRegel({ draad: draadNaam(e.agentId), ms: e.durationMs, reden: e.reason, verzoeken: (stappen.get(e.agentId ?? '') ?? 0) - (beurtBegin.get(e.agentId ?? '') ?? 0), b }))
      const hulpBeurt = e.agentId ? ketenHulp.get(e.agentId) : undefined
      if (e.agentId && hulpBeurt !== undefined) {
        const som = ketenSom.get(e.agentId) ?? { n: 0, uit: 0, usd: 0 }
        const ms = Math.round(e.durationMs ?? 0)
        const goed = e.reason === 'answer'
        // done after the turn that started it ended: its numbers stay in its own line, not in the turn running now
        const na = hulpBeurt !== nr
        if (!na) {
          ketenBeurt.hulpVerzoeken += som.n
          ketenBeurt.hulpUit += som.uit
          ketenBeurt.hulpUsd += som.usd
          ketenBeurt.hulpMs += ms
          if (!goed) ketenBeurt.hulpFout++
        }
        ketenSom.delete(e.agentId)
        ketenHulp.delete(e.agentId)
        void ketenLog($, { k: 'hulpklaar', b: hulpBeurt, ...(na ? { na: 1 } : {}), d: draadNaam(e.agentId), ms, reden: logSoort(e.reason, 30), verzoeken: (stappen.get(e.agentId) ?? 0) - (beurtBegin.get(e.agentId) ?? 0), uit: som.uit, usd: r6(som.usd) })
      }
      if (!e.agentId) {
        // one line per turn of the main chat in which the chain did something: what the main model and the writers cost, and what went wrong
        const b = ketenBeurt
        const hoofd = ketenSom.get('') ?? { n: 0, uit: 0, usd: 0 }
        ketenBeurt = ketenBeurtLeeg()
        ketenSom.delete('')
        if (overname && !overname.klaar) {
          // the turn of the main chat is over: the bar shows done, then the line goes
          overname.klaar = true
          overnameMeld($)
          overnameWis = $.clock.after(8000, () => {
            overname = null
            overnameWis = null
            $.ui.status('')
            $.ui.invalidate('ui.render')
          })
        }
        if (b.hulp > 0 || b.gelezen > 0 || b.leesFout > 0)
          void ketenLog($, { k: 'beurt', b: nr, open: ketenOpen(nr), ms: Math.round(e.durationMs ?? 0), reden: logSoort(e.reason, 30), hoofdVerzoeken: hoofd.n, hoofdUit: hoofd.uit, hoofdUsd: r6(hoofd.usd), hulp: b.hulp, hulpVerzoeken: b.hulpVerzoeken, hulpUit: b.hulpUit, hulpUsd: r6(b.hulpUsd), hulpMs: b.hulpMs, hulpFout: b.hulpFout, gelezen: b.gelezen, leesFout: b.leesFout })
      }
    } catch {
      // the log book never stands in the way of the answer
    }
    // each step runs in turn; the loop stops before the next step once the engine has aborted the hook
    const afsluit: Array<[string, () => Promise<unknown>]> = []
    if (!e.agentId) {
      bezig = false
      afsluit.push(
        ['bewaarKas', async () => bewaarKas($)],
        ['bewaarBoek', () => bewaarBoek($).catch(() => undefined)],
        ['bewaarSpaar', () => bewaarSpaar($).catch(() => undefined)],
        ['bewaarSchade', () => bewaarSchade($).catch(() => undefined)],
        ['kijkVanzelf', () => kijkVanzelf($).catch(() => undefined)],
        ['ijkAbo', () => ijkAbo($).catch(() => undefined)],
        ['bewaarLimieten', () => bewaarLimieten($).catch(() => undefined)],
        ['weekMelding', () => weekMelding($).catch(() => undefined)],
        ['bewaarRedenen', () => bewaarRedenen($).catch(() => undefined)],
        ['zetLui', async () => zetLui($, (await leesLui($)).klaar).catch(() => undefined)],
        ['misschienDenk', () => misschienDenk($).catch(() => undefined)],
        ['misschien', () => misschien($).catch(() => undefined)],
        ['planWarm', () => planWarm($).catch(() => undefined)],
        ['planPauze', () => planPauze($).catch(() => undefined)],
      )
      if (e.reason === 'answer' && !e.isAborted) afsluit.push(['planDuw', () => planDuw($).catch(() => undefined)])
      afsluit.push(['bewaarLog', async () => bewaarLog($)])
    }
    afsluit.push(['ververs', async () => {
      if (!e.agentId && (await ververs($))) $.ui.log(`tokensaver.ai: ${cijfers(await read($, stand))}`)
    }])
    const klaar = await loopStappen(afsluit, next.signal, () => Date.now())
    if (!klaar) return next(e)

    void meldStuur($).catch(() => undefined) // at most once an hour (meld.ts)

    return next(e)
  }).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'turn.complete', next.error.kind, `${next.error.message ?? ''} | stap ${loopStand.stap} | ${Math.round((Date.now() - loopStand.begin) / 1000)}s`)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const isUit = await read($, uit)
    const x = await read($, stand)
    const { Box, Button, Progress, Text } = $.ui.resolve(e)
    const o = overname
    const voortgang = o ? (
      <Box flexDirection="column">
        <Text bold>{`${tr('Chat wordt overgenomen', 'Taking over chat')} ${o.titel}`}</Text>
        <Progress
          label={tr('Chat overnemen', 'Taking over chat')}
          value={o.gelezen + (o.klaar ? 1 : 0)}
          max={o.paden.length + 1}
          valueText={tr(`${o.gelezen + (o.klaar ? 1 : 0)} van ${o.paden.length + 1}`, `${o.gelezen + (o.klaar ? 1 : 0)} of ${o.paden.length + 1}`)}
        />
      </Box>
    ) : null

    return (
      // In a narrow terminal the row was squeezed: the name broke into three lines and the texts ran through each other. Now the
      // name stays whole and what does not fit goes to the next line.
      <Box flexDirection="column">
      {voortgang}
      <Box gap={1} alignItems="center" flexWrap="wrap">
        <Box gap={1} flexShrink={0}>
          <Text color={isUit ? 'inactive' : 'success'}>●</Text>
          <Text bold>tokensaver.ai</Text>
        </Box>
        <Text dimColor>{balk(isUit, x)}</Text>
        <Button
          key="wissel"
          plain
          dimColor
          label={isUit ? tr('Zet aan', 'Turn on') : tr('Zet uit', 'Turn off')}
          onPress={async () => {
            try {
              await zet($, !(await lees($)))
            } catch {
              $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
            }
          }}
        />
        <Button key="instellingen" plain dimColor label={tr('Instellingen', 'Settings')} onPress={async () => void ((await openPaneel($).catch(() => null))?.isPlaced || $.ui.toast(geenPaneel()))} />
      </Box>
      </Box>
    )
  })

  // The settings page: three tabs, so each screen answers one question. Overzicht: what did it save and how is it set.
  // Instellingen: the switches. Verbruik: where the numbers come from. The AI only proposes, the person applies.
  on('ui.render', { component: 'Pane', requestId: PANEEL }, async ($, e) => {
    const { Box, Button, Text, Link, Input } = $.ui.resolve(e) as ReturnType<typeof $.ui.resolve> & { Link?: (p: { href: string; label?: string }) => unknown; Input?: (p: { key: string; label?: string; placeholder?: string; submitLabel?: string; value?: string; onSubmit: (value: string) => void }) => unknown }
    const nodeOntbreekt = await read($, nodeAtoom)
    /** The buy page as a link the surface itself opens (Claude Code 2.1.345 refuses $.ui.browse, so a Button cannot open it). Without
     * a Link the old button stays, which copies the address. */
    const koopKnop = (sleutel: string) =>
      Link ? (
        <Text key={sleutel} bold>
          <Link href={koopAdres()} label={tr('[ Tegoed kopen ]', '[ Buy credit ]')} />
        </Text>
      ) : (
        <Button key={sleutel} variant="primary" label={tr('Tegoed kopen', 'Buy credit')} onPress={async p => koop($, p?.surface)} />
      )
    // while the pane is open the balance is asked at most once a minute (after buying the credit it shows); the timer stops when the pane closes
    if (!koopTicket) void haalKaartje($) // not waited on in the render: the next render has it
    if (!paneelVerversen) paneelTikken($)
    const meter = await paneelMeter($)
    // all at once: one after the other these small reads took 100 to 400 ms on every click
    const [taalNu, taalRuw, p, isUit, isKaartUit, isBesteedUit, warmMax, isEenControle, toernooiAan, magToernooi, beeldNu, ketenRuw, tekstenNu, magBeeld, grensNu, denkNu, pauzeNu, naSamenStand, kortNu, lesNu, lesPaneel] = await Promise.all([
      leesTaal($).catch(() => taal()),
      taalPad($).then(pad => $.fs.read(pad)).catch(() => ''),
      read($, paneel),
      lees($),
      leesKaartUit($),
      leesBesteedUit($),
      leesWarm($),
      leesEenControle($),
      leesToernooi($),
      magHier($, 'toernooi'),
      leesBeeldKeuze($),
      map($).then(m => $.fs.read(`${m}/LeanMap/keten`)).catch(() => ''),
      tekstenHier($).catch(() => null),
      magHier($, 'beeld'),
      leesGrens($),
      leesDenk($),
      leesPauzeStand($),
      map($).then(m => $.fs.read(`${m}/LeanMap/nasamen`)).catch(() => '').then(leesNaSamen),
      map($).then(m => $.fs.read(`${m}/LeanMap/kortsamen`)).catch(() => '').then(leesKortSamen),
      map($).then(m => $.fs.read(`${m}/LeanMap/lessenlijst`)).catch(() => '').then(leesLessenStand),
      leesLessenBestand($).catch(() => null),
    ])
    const meerNu = await leesBeeldMeer($)
    const isTaalGekozen = leesKeuze(taalRuw) !== null
    const isToernooi = toernooiAan && magToernooi
    const ketenNu = ketenDrempel(ketenRuw)
    const wachtKeten = !!ketenNu && !ketenZin(ketenNu, tekstenNu)
    const wachtToernooi = isToernooi && typeof tekstenNu?.toernooi !== 'string'
    const vs = p.tab === 'instellingen' ? await vensterStand($).catch(() => null) : null
    const tabel = p.tab === 'instellingen' ? await tabelPaneel($) : { prog: '', model: '', tekst: '' }
    const nu ={ hulpmodel: grensNu as '' | 'opus' | 'sonnet', hulpdenken: denkNu as '' | 'medium' | 'low' }
    await meter.stap('schakelaars')
    const boekNu = voegSamen(await leesBoek($), teller)
    const x = beeld(boekNu, await vandaag($))
    const sbBoek = voegSpaar(await toonSpaar($), spaar)
    const sb = spaarBeeld(sbBoek, await vandaag($))
    await meter.stap('boek')
    // all accounts on this computer together: only for the table beside the per-request look-back, which is over all accounts too
    const sbAlleBoek = (await leesSpaarAnderen($).catch(() => [])).reduce(voegSpaar, sbBoek)
    await meter.stap('anderen')
    const abo = await leesAbo($)
    const bron = await leesBron($)
    const lic = await snel($, 'licentie', () => licentie($))
    await meter.stap('licentie')
    const dagNu = await vandaag($)
    const spaarAlles = voegSpaar(await toonSpaar($), spaar)
    const sch = schadeBeeld(voegSchade(await leesSchade($), schade), dagNu)
    const vz = await laadVanzelf($).catch(() => vanzelf)
    const terug = await leesTerug($)
    await meter.stap('spaar-licentie')
    const pvRuw = await leesPV($)
    await meter.stap('perverzoek')
    const pvTekst = perVerzoekTekst(pvRuw)
    const pv = perVerzoekDelen(pvRuw)
    const pvVerschil = perVerzoekVerschil(pvRuw)
    // the same days as the look-back: a count that starts earlier would be set beside a difference it is not a part of
    const sbAlle = spaarBeeld(spaarVanaf(sbAlleBoek, pvRuw?.sinds ?? ''), dagNu)
    // the 100% of the savings card: what the requests since the start would have cost at the price per request before the plugin
    const pvBetaald = pvRuw?.na.usd ?? 0
    const pvZonder = pvBetaald + pvVerschil
    const vanZonder = (n: number) => (pvZonder > 0 ? `${Math.round((100 * n) / pvZonder)}%` : '')
    // compacting earlier, looked back on over the chats since the plugin (calculated), and the part of it the live count did not hold
    const vensterTerug = vensterTerugUsd(pvRuw, sb.sinds)
    const vensterExtra = Math.max(0, vensterTerug - (sb.totaal.onderdeel.venster ?? 0))
    const pvWaar = verschilWaar(pvRuw)
    const pvHulp = hulpDeel(pvRuw)
    // today and the last 7 days in the measure of the big amount: the day book's requests at the old price per request, minus their cost
    const beeldTel = await leesBeeldTel($)
    const dezeVersie = await eigenVersie($)
    const huisMap = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
    const instPad = `${huisMap}/.claude/settings.json`
    const isAutoAan = staatAan(await $.fs.read(instPad).catch(() => ''))
    const autoKnop = (
      <Button
        key="autobijwerken"
        variant="primary"
        label={tr('Zet automatisch bijwerken aan', 'Turn on automatic updates')}
        onPress={async () => {
          const oud = await $.fs.read(instPad).catch(() => '')
          const nieuw = zetAan(oud, await $.fs.read(`${huisMap}/.claude/plugins/known_marketplaces.json`).catch(() => ''))
          const isGelukt = nieuw !== null && (await $.fs.write(instPad, nieuw).then(() => true, () => false))
          $.ui.toast(
            isGelukt
              ? tr('Automatisch bijwerken staat aan. Claude Code haalt een nieuwe versie voortaan zelf op bij het starten.', 'Automatic updates are on. From now on Claude Code fetches a new version itself at startup.')
              : tr('Dat lukte niet. Zet het aan via /plugin, Marketplaces, tokensaver-ai, Turn on auto-update.', 'That did not work. Turn it on via /plugin, Marketplaces, tokensaver-ai, Turn on auto-update.'),
          )
          await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
        }}
      />
    )
    const nieuweVersie = versieTekst(dezeVersie, leesStand(await $.fs.read(await versiePad($)).catch(() => '')).nieuwste)
    const usd = (n: number) => dollar(n)
    await meter.stap('versie')
    const tegoedHier = await snel($, 'tegoed', () => leesTegoedHier($))
    await meter.stap('tegoed')
    const tegoedNu = saldo(tegoedHier)
    const welkomNu = tegoedNu > 0 ? tegoedHier.codes.find(isWelkom) : undefined
    // the credit at the top of every tab wherever it is charged, so nobody has to look for it on the settings tab
    const tegoedKop =
      BETALEN_AAN && moetBetalen(lic, planVoor(bron, planNu))
        ? tegoedHier.v === 2 && tegoedHier.verlopen
          ? tr('tegoed: even verbinding nodig met de server', 'credit: a connection with the server is needed')
          : tegoedHier.v === 2 && tegoedHier.computers !== undefined && tegoedHier.computers > 0
            ? tr(`tegoed $${tegoedNu.toFixed(2).replace('.', ',')} (account, ${tegoedHier.computers} ${tegoedHier.computers === 1 ? 'computer' : 'computers'})`, `credit $${tegoedNu.toFixed(2)} (account, ${tegoedHier.computers} ${tegoedHier.computers === 1 ? 'computer' : 'computers'})`)
            : tr(`tegoed $${tegoedNu.toFixed(2).replace('.', ',')}${welkomNu ? ' (welkomsttegoed)' : ''}`, `credit $${tegoedNu.toFixed(2)}${welkomNu ? ' (welcome credit)' : ''}`)
        : ''
    // the technique shut for want of credit, or nearly so: at the top of the overview, with the button to buy
    const openNuHier = await snel($, 'open', () => openHier($)).catch(() => new Set<string>(FUNCTIES.map(([f]) => f)))
    await meter.stap('open')
    await meter.log(p.tab).catch(() => undefined)
    const isDicht = BETALEN_AAN && lic.betaald.some(f => !openNuHier.has(f))
    const isBijnaOp = BETALEN_AAN && !isDicht && tegoedNu > 0 && tegoedNu < BIJNA_OP && moetBetalen(lic, planVoor(bron, planNu))
    const tegoedLet = (isDicht || isBijnaOp) && (
      <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor="warning" paddingX={1}>
        <Text color="warning">
          {isDicht
            ? tr('Tegoed op: de techniek staat uit. De gratis instellingen werken door.', 'Credit used up: the technique is off. The free settings keep working.')
            : tr(`Tegoed bijna op: nog ${usd(tegoedNu)}.`, `Credit nearly used up: ${usd(tegoedNu)} left.`)}
        </Text>
        <Box>{koopKnop('koop-let')}</Box>
      </Box>
    )
    // without node.js the plugin cannot reach the server: no account, no welcome credit. At the top of the overview, beside the credit warning.
    const nodeLet = nodeOntbreekt && (
      <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor="warning" paddingX={1} key="node">
        <Text color="warning">{tr('Voor je tegoed heeft tokensaver.ai Node.js nodig. Installeer het via https://nodejs.org en start Claude Code opnieuw.', 'tokensaver.ai needs Node.js for your credit. Install it from https://nodejs.org and restart Claude Code.')}</Text>
        {Link ? <Link href="https://nodejs.org" label="https://nodejs.org" /> : null}
      </Box>
    )
    const DEELNAAM: Record<string, string> =
      taalNu === 'en' ? { kaart: 'Map', kort: 'Shortening output', warm: 'Keeping cache warm', pauze: 'Summarising before a pause', beeld: 'File as image' } : { kaart: 'Kaart', kort: 'Uitvoer inkorten', warm: 'Cache warmhouden', pauze: 'Samenvatten voor een pauze', beeld: 'Bestand als afbeelding' }
    const schrijf = async (naam: string, waarde: string) => {
      try {
        await $.fs.write(`${await map($)}/LeanMap/${naam}`, waarde)
        // a part a person puts on again starts a new week
        if (naam === 'kaartuit' && waarde !== '1') await weerAan($, 'kaart')
        if (naam === 'warmhouden' && waarde !== '0') await weerAan($, 'warm')
        if (naam === 'beeld' && waarde !== '0') await weerAan($, 'beeld')
      } catch {
        $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
      }
      await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
    }
    const stip = (isAan: boolean, label: string) => `${isAan ? '● ' : '○ '}${label}`
    const optie = (isAan: boolean, label: string) => ({ label: stip(isAan, label), variant: isAan ? ('primary' as const) : undefined, dimColor: !isAan })
    const keuze = (naam: 'hulpmodel' | 'hulpdenken', opties: readonly (readonly [string, string])[]) =>
      opties.map(([w, l]) => <Button key={`${naam}-${w || 'geen'}`} {...optie(nu[naam] === w, l)} onPress={() => schrijf(naam, w)} />)
    // One amount, in the money really paid: API dollars, or the subscription's share once it is measured.
    const plus = (p: Herkomst, q: Herkomst): Herkomst => ({ api: p.api + q.api, abo: p.abo + q.abo, onbekend: p.onbekend + q.onbekend })
    const isOmgerekend = aboWaarde(abo, 1) !== null
    // the plan's price is assumed: said beside every explanation of the charge, and only when there is one
    const isAangenomen = BETALEN_AAN && bron === 'abo' && planPrijs(planNu).isAangenomen && moetBetalen(lic, planVoor(bron, planNu))
    const som = (v: Herkomst) => v.api + v.abo + v.onbekend
    // an amount as a share of one weekly limit: worded so it is not read as the share saved
    const weekDeel = (n: number) => {
      const w = aboWaarde(abo, n)

      return w ? tr(`evenveel als ${w.pct.toFixed(1).replace('.', ',')}% van één weeklimiet`, `as much as ${w.pct.toFixed(1)}% of one weekly limit`) : ''
    }
    const delen = (v: Herkomst): [string, string] => {
      const alles = som(v)
      if (Math.abs(alles) < 0.005) return ['–', '']

      // the API value first, as the per-request comparison is in API prices too; the subscription share only beside it
      return [dollar(alles), tr('API-waarde', 'API value')]
    }
    // a period: the live count of tokensaver's technique (the main measure), with the per-request comparison of the very same days beside it
    // a share of the weekly limit only beside the amount of one week: the limit is per week, so the total since the start gets none
    const periode = (vak: Tijdvak, metWeek: boolean): [string, string] => {
      const geteld = som(vak.eigen)

      return [Math.abs(geteld) < 0.005 ? '–' : dollar(geteld), metWeek && vak.eigen.abo > 0 ? weekDeel(vak.eigen.abo) : '']
    }
    // the savings card's rows: what is counted live, what is calculated afterwards, and with the per-request comparison what is left;
    // each row says which of the three it is, in words that need no explanation
    // beside the look-back the rows are of all accounts together, as the look-back is: one measure in one table
    const tb = pv && pvVerschil > 0 ? sbAlle : sb
    // compacting earlier is its own row: it is calculated (what the same requests would have cost with a larger context), not counted
    const vensterLive = tb.totaal.onderdeel.venster ?? 0
    const vensterRij = Math.max(vensterTerug, vensterLive)
    const eigenRij = som(tb.totaal.eigen) - vensterLive
    const aantoonbaar = eigenRij + som(tb.totaal.instelling) + vensterRij
    const rest = pv ? pvVerschil - aantoonbaar : 0
    // the parts are counted per action, the difference is an average per request: they can add up to more than the difference,
    // and then a share of the 100% beside them would say that a part is larger than the whole
    const isMeerDanVerschil = !!pv && pvVerschil > 0 && rest <= -0.005
    const spaarRijen: [string, string, number, string][] = [
      ['b-eigen', tr('Door tokensaver-techniek', "By tokensaver's technique"), eigenRij, tr('live geteld', 'counted live')],
      ...(vensterRij >= 0.005 ? [['b-venster', tr('Door eerder samenvatten', 'By compacting earlier'), vensterRij, tr('berekend', 'calculated')] as [string, string, number, string]] : []),
      ...(rest >= 0.005 ? [['b-rest', tr('Rest van het verschil', 'Rest of the difference'), rest, tr('niet geteld', 'not counted')] as [string, string, number, string]] : []),
    ]
    const WAAR_NAAM: Record<'nieuw' | 'uit' | 'lees', [string, string]> = {
      nieuw: ['Nieuw in de context (cache schrijven)', 'New in the context (cache writes)'],
      uit: ['Wat de AI schrijft, ook denkwerk', 'What the AI writes, thinking included'],
      lees: ['De context bij elk verzoek (cache lezen)', 'The context with each request (cache reads)'],
    }
    const tokens = (n: number) => {
      const komma = (x: string) => (taalNu === 'en' ? x : x.replace('.', ','))
      if (n >= 1e6) return `${komma((n / 1e6).toFixed(1))}${tr(' mln', 'M')}`
      if (n >= 10_000) return `${Math.round(n / 1000)}k`

      return n >= 1000 ? `${komma((n / 1000).toFixed(1))}k` : `${Math.round(n)}`
    }
    // beside a part's counted amount: for image reading how often and the tokens, for compacting earlier the amount looked back on
    const deelErbij = (k: string) => {
      const b = sch.totaal.beeld
      if (k === 'beeld' && beeldTel)
        return tr(
          `${beeldTel.n} keer, ${tokens(beeldTel.inG)} beeldtokens i.p.v. ${tokens(beeldTel.inZ)} als tekst (berekend)${b && b.n > 0 ? `; ${b.terug} van ${b.n} keer daarna toch als tekst gelezen` : ''}`,
          `${beeldTel.n} times, ${tokens(beeldTel.inG)} image tokens instead of ${tokens(beeldTel.inZ)} as text (calculated)${b && b.n > 0 ? `; ${b.terug} of ${b.n} times read as text after all` : ''}`,
        )
      if (k === 'venster' && vensterTerug >= 0.005) return tr(`live berekend; achteraf berekend ${usd(vensterTerug)} sinds ${datum(sb.sinds)}`, `calculated live; calculated afterwards ${usd(vensterTerug)} since ${datum(sb.sinds)}`)

      return ''
    }
    // what is estimated or calculated, beside the counted amount, never added to it (a subagent can be in both: no sum)
    const erbij = (t: Tijdvak) => {
      const g = (t.schatting[GESCHAT] ?? 0) + (t.schatting[GESCHAT_ZELF] ?? 0)
      const f = t.schatting[GESCHAT_FABLE] ?? 0

      return `${g >= 0.005 ? tr(`; geschat ${dollar(g)}`, `; estimated ${dollar(g)}`) : ''}${f >= 0.005 ? tr(`; van Fable afgehaald ${dollar(f)}`, `; taken off Fable ${dollar(f)}`) : ''}`
    }
    // free or with credit, straight from the licence rules (FUNCTIES and the licence that applies): no second list here
    const SLEUTEL_FUNCTIE: Record<string, string> = { kaart: 'kaart', warm: 'warmhouden', controle: 'eencontrole', denk: 'hulpdenken', uitbesteden: 'uitbesteden', hulpmodel: 'hulpmodel', beeld: 'beeld', toernooi: 'toernooi' }
    const etiket = (sleutel: string): string | null => {
      const f = SLEUTEL_FUNCTIE[sleutel]
      if (!f || !FUNCTIES.some(([n]) => n === f)) return null
      // what it costs everyone (the plugin's own rules), then whether it is open for this person (a licence or credit)
      if (!(BETALEN_AAN ? BELEID : lic).betaald.includes(f)) return tr('gratis', 'free')
      const isOpenHier = !lic.betaald.includes(f) || !moetBetalen(lic, planVoor(bron, planNu)) || (lic.open.includes(f) && (lic.tot === '' || dagNu <= lic.tot)) || tegoedNu > 0
      return isOpenHier ? tr('met tegoed · open voor jou', 'with credit · open for you') : tr('met tegoed', 'with credit')
    }
    // a card that stays open: the title and what is in it
    const kaartje = (titel: string, inhoud: RenderChildren, kleur?: 'success' | 'warning') => (
      <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor={kleur} borderDimColor={!kleur} paddingX={1}>
        <Text bold color={kleur}>{titel}</Text>
        {inhoud}
      </Box>
    )
    // a row that folds: one line with the title on the left and its value now on the right (after the free/credit tag on the settings
    // tab); when open, the content below it, indented. No border around a closed row, so a narrow pane wraps it neatly.
    const klap = (sleutel: string, titel: string, stand: string, inhoud: RenderChildren) => {
      const isOpen = (p.uitleg ?? []).includes(sleutel)
      const tag = p.tab === 'instellingen' ? etiket(sleutel) : null

      return (
        <Box key={`klap-${sleutel}`} flexDirection="column">
          <Box flexDirection="row" flexWrap="wrap" columnGap={2} justifyContent="space-between">
            <Button
              key={`uitleg-${sleutel}`}
              plain
              label={`${isOpen ? '▾' : '▸'} ${titel}`}
              onPress={async () => void (await update($, paneel, q => ({ ...q, uitleg: isOpen ? (q.uitleg ?? []).filter(k => k !== sleutel) : [...(q.uitleg ?? []), sleutel] })))}
            />
            {stand !== '' || tag ? (
              <Box columnGap={1}>
                {tag ? <Text dimColor>{` [${tag}]`}</Text> : null}
                {stand !== '' ? <Text bold>{stand}</Text> : null}
              </Box>
            ) : null}
          </Box>
          {isOpen ? (
            <Box flexDirection="column" paddingLeft={2} marginBottom={1}>
              {inhoud}
            </Box>
          ) : null}
        </Box>
      )
    }
    // an explanation as points: a short bold heading, its text in the normal colour under it, a blank line between points
    const punten = (lijst: [string, string | RenderChildren][]) => (
      <Box flexDirection="column" marginTop={1}>
        {lijst.map(([kopje, tekst], i) => (
          <Box key={`punt-${i}`} flexDirection="column" marginTop={i > 0 ? 1 : 0}>
            <Text bold>{kopje}</Text>
            {typeof tekst === 'string' ? <Text>{tekst}</Text> : <Box flexDirection="column">{tekst}</Box>}
          </Box>
        ))}
      </Box>
    )
    const rij = (sleutel: string, links: string, rechts: string) => (
      <Box key={sleutel}>
        <Box width={24}>
          <Text dimColor>{links}</Text>
        </Box>
        <Text>{rechts}</Text>
      </Box>
    )
    const TABS = [
      ['overzicht', tr('Overzicht', 'Overview')],
      ['instellingen', tr('Instellingen', 'Settings')],
      ['verbruik', tr('Verbruik en prijzen', 'Usage and prices')],
      ['delen', tr('Chats delen', 'Share chats')],
    ] as const
    const kop = (
      <Box flexDirection="column">
        {/* narrow pane: the name and the version each stay whole, the version goes to the next line when it does not fit */}
        <Box justifyContent="space-between" flexWrap="wrap" columnGap={1}>
          <Box gap={1} flexShrink={0}>
            <Text color={isUit ? 'inactive' : 'success'}>●</Text>
            <Text bold>tokensaver.ai</Text>
            <Text dimColor>{isUit ? tr('staat uit', 'is off') : tr('staat aan', 'is on')}</Text>
          </Box>
          <Text dimColor>{dezeVersie ? tr(`versie ${dezeVersie}`, `version ${dezeVersie}`) : ''}</Text>
        </Box>
        {/* the credit on a line of its own: beside the name it broke into pieces in a narrow pane */}
        {tegoedKop && (
          <Box>
            <Text>{tegoedKop}</Text>
          </Box>
        )}
        {nieuweVersie && (
          <Box flexDirection="column" marginTop={1} borderStyle="round" borderColor="warning" paddingX={1}>
            <Text color="warning">{nieuweVersie}</Text>
            <Box gap={1}>
              {!isAutoAan && autoKnop}
              <Button
                key="bijwerken"
                label={tr('Kopieer de opdracht om bij te werken', 'Copy the command to update')}
                onPress={async () => {
                  const isGekopieerd = await $.ui.copy({ text: BIJWERK }).then(() => true, () => false)
                  $.ui.toast(isGekopieerd ? tr('Gekopieerd. Plak het in een terminal en start Claude Code daarna opnieuw.', 'Copied. Paste it in a terminal, then restart Claude Code.') : tr(`Typ in een terminal: ${BIJWERK}`, `Type in a terminal: ${BIJWERK}`))
                }}
              />
            </Box>
          </Box>
        )}
        <Box marginTop={1} columnGap={1} flexWrap="wrap">
          {TABS.map(([t, l]) => (
            <Button key={`tab-${t}`} {...optie(p.tab === t, l)} onPress={async () => {
              if (t === 'delen') {
                // the old list stays on screen and is read again in the background
                if (deelLijst) deelLijst = { ...deelLijst, t: 0 }
                deelMeer = false
                deelZoek = ''
                deelKeuze.clear()
                deelNeem = null
                deelKoppel = false
              }
              await update($, paneel, q => ({ ...q, tab: t }))
            }} />
          ))}
        </Box>
      </Box>
    )
    const groep = (naam: string) => (
      <Box key={`groep-${naam}`} marginTop={1}>
        <Text bold dimColor>
          {naam.toUpperCase()}
        </Text>
      </Box>
    )
    // a line of the savings card: what it is with its note under it on the left, the amount in bold on the right.
    // No fixed widths, so it stays a clean two-column list in a narrow pane too.
    const regel = (sleutel: string, label: string, klein: string, bedrag: string, kleur?: 'success') => (
      <Box key={sleutel} justifyContent="space-between" gap={2}>
        <Box flexDirection="column">
          <Text>{label}</Text>
          {klein !== '' && <Text dimColor>{klein}</Text>}
        </Box>
        <Text bold color={kleur}>
          {bedrag}
        </Text>
      </Box>
    )

    // Geavanceerd: every setting of the table, with its value for this program and model. A value is written as an own rule for them
    // (the same write as the other settings, then the table is read again); 'Terug naar standaard' takes the setting's key out of it.
    const tabelZegt = (v: unknown) => (typeof v === 'boolean' ? tr(v ? 'aan' : 'uit', v ? 'on' : 'off') : typeof v === 'number' && taalNu !== 'en' ? String(v).replace('.', ',') : String(v))
    const tabelSchrijf = async (sleutel: string, nieuw: Waarde | null) => {
      const { prog, model, tekst } = tabel
      if (!model) return $.ui.toast(tr('Er is nog geen model bekend: stuur eerst een bericht.', 'No model is known yet: send a message first.'))
      if (nieuw === null) {
        const zonder = wisEigen(sleutel, prog, model, tekst)
        if (zonder === tekst) return
        await schrijf('tabel.json', zonder)
      } else {
        if (waardeFout(sleutel, nieuw) !== null) return $.ui.toast(tr('Niet opgeslagen: die waarde mag niet.', 'Not saved: that value is not allowed.'))
        const eigen = leesEigen(tekst).find(r => r.programma === prog && r.model === model.toLowerCase())
        await schrijf('tabel.json', zetEigen({ programma: prog, model, waarden: { ...(eigen?.waarden ?? {}), [sleutel]: nieuw } }, tekst))
      }
      await leesTabel($).catch(() => undefined)
    }
    const tabelRij = (sleutel: string) => {
      const s = instellingen()[sleutel]
      const nu = berekenMet(sleutel, tabel.model, tabel.prog, [regelsIngebouwd, leesEigen(tabel.tekst)])
      const standaard = berekenMet(sleutel, tabel.model, tabel.prog, [regelsIngebouwd])
      const knoppen =
        s.soort === 'aan' ? (
          [
            <Button key={`${sleutel}-aan`} {...optie(nu === true, tr('aan', 'on'))} onPress={() => tabelSchrijf(sleutel, true)} />,
            <Button key={`${sleutel}-uit`} {...optie(nu === false, tr('uit', 'off'))} onPress={() => tabelSchrijf(sleutel, false)} />,
          ]
        ) : s.soort === 'keuze' ? (
          (s.keuzes ?? []).map(w => <Button key={`${sleutel}-${w}`} {...optie(nu === w, w)} onPress={() => tabelSchrijf(sleutel, w)} />)
        ) : Input ? (
          <Input
            key={`${sleutel}-veld`}
            label={tr('Nieuwe waarde:', 'New value:')}
            placeholder={tabelZegt(nu)}
            submitLabel={tr('zet', 'set')}
            onSubmit={async (value: string) => {
              const t = value.trim()
              if (t === '') return
              await tabelSchrijf(sleutel, s.soort === 'getal' ? Number(t.replace(',', '.')) : t)
            }}
          />
        ) : s.soort === 'getal' ? (
          [
            <Button key={`${sleutel}-min`} label="−10%" onPress={() => tabelSchrijf(sleutel, Number((Number(nu) * 0.9).toPrecision(6)))} />,
            <Button key={`${sleutel}-plus`} label="+10%" onPress={() => tabelSchrijf(sleutel, Number((Number(nu) * 1.1).toPrecision(6)))} />,
          ]
        ) : null
      return (
        <Box key={`adv-${sleutel}`} flexDirection="column" marginTop={1}>
          <Text bold>{sleutel}</Text>
          <Text dimColor>{tr(s.uitlegNl ?? s.uitleg, s.uitleg)}</Text>
          <Text>
            {tr('Nu', 'Now')}: {tabelZegt(nu)}
            {nu !== standaard ? tr(`; standaard ${tabelZegt(standaard)}`, `; default ${tabelZegt(standaard)}`) : ''}
          </Text>
          <Box columnGap={1} flexWrap="wrap">
            {knoppen}
            <Button key={`${sleutel}-standaard`} plain dimColor label={tr('Terug naar standaard', 'Back to default')} onPress={() => tabelSchrijf(sleutel, null)} />
          </Box>
        </Box>
      )
    }

    if (p.tab === 'instellingen')
      return (
        <Box flexDirection="column">
          {kop}
          <Text>{tr(`Je werkt met ${tabel.prog} en ${tabel.model || 'nog geen model'}.`, `You work with ${tabel.prog} and ${tabel.model || 'no model yet'}.`)}</Text>
          <Text dimColor>
            {tr(
              `Gratis: model en denkniveau van hulpagents, dit paneel en de tellers. Met tegoed: de tokensaver-techniek (kaart, ingekorte uitvoer, korter begin, zuinige browser, beeld, warmhouden, uit handen geven, een controle per bouw); ${aandeelTekst(tegoedHier)} van wat die aantoonbaar bespaart.`,
              `Free: model and thinking level of subagents, this panel and the counters. With credit: tokensaver's technique (map, shortened output, shorter start, lean browser, image, keep warm, hand off, one review per build); ${aandeelTekst(tegoedHier)} of what it provably saves.`,
            )}
          </Text>
          {kaartje(
            `Tokensaver: ${isUit ? tr('uit', 'off') : tr('aan', 'on')}`,
            <Box flexDirection="column">
              <Box>
                <Button
                  key="aanuit"
                  label={isUit ? tr('Zet aan', 'Turn on') : tr('Zet uit', 'Turn off')}
                  onPress={async () => {
                    try {
                      await zet($, !(await lees($)))
                    } catch {
                      $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
                    }
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
              </Box>
              <Text dimColor>{tr('Alles in een keer aan of uit, voor alle chats.', 'Everything on or off at once, for all chats.')}</Text>
            </Box>,
          )}
          {kaartje(
            tr('Tegoed', 'Credit'),
            <Box flexDirection="column">
              {/* nothing has to be paid for: one plain line, no credit or 5% that would suggest a charge */}
              {lic.betaald.length === 0 || !moetBetalen(lic, planVoor(bron, planNu)) ? (
                rij('t-licentie', tr('Nu', 'Now'), BETALEN_AAN && lic.betaald.length === 0 ? tr('je licentie zet alles open; er wordt niets afgeschreven', 'your licence opens everything; nothing is charged') : `${licentieTekst(lic, planVoor(bron, planNu), dagNu, tegoedNu)}${tr('; er wordt niets afgeschreven', '; nothing is charged')}`)
              ) : (
                <Box flexDirection="column">
                  {rij('t-tegoed', tr('Tegoed', 'Credit'), usd(Math.max(0, tegoedNu)))}
                  {welkomNu && rij('t-welkom', tr('Welkomsttegoed', 'Welcome credit'), tr(`${dollar(welkomNu.usd)}: hiermee staan de betaalde onderdelen aan`, `${dollar(welkomNu.usd)}: this turns the paid parts on`))}
                  {rij('t-licentie', tr('Licentie', 'Licence'), licentieTekst(lic, planVoor(bron, planNu), dagNu, tegoedNu))}
                  {rij('t-af', tr('Afschrijving', 'Charge'), tr(`${aandeelTekst(tegoedHier)} van de aantoonbare besparing`, `${aandeelTekst(tegoedHier)} of the provable saving`))}
                  {isAangenomen && <Text dimColor>{aannameTekst(planNu)}</Text>}
                </Box>
              )}
              {BETALEN_AAN && (
                <Box flexDirection="column">
                  <Box>
                    {koopKnop('koop')}
                    {/* the code is typed here, in the pane (the same as /tokensaver tegoed <code>): no prompt, so no sign-in. Without Input the button stays */}
                    {Input ? (
                      <Input
                        key="code"
                        label={tr('Code:', 'Code:')}
                        placeholder={tr('plak je code', 'paste your code')}
                        submitLabel={tr('activeren', 'activate')}
                        onSubmit={async (value: string) => {
                          const code = codeVan(value)
                          if (!code) return
                          $.ui.toast(tr('Code wordt gecontroleerd…', 'Checking code…'))
                          $.ui.toast(await voerCodeIn($, code))
                          await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                          meldVeilig($, 'actie', 'paneel', 'code')
                        }}
                      />
                    ) : (
                      <Button
                        key="code"
                        label={tr('Code invoeren', 'Enter code')}
                        onPress={async () => {
                          // the same as /tokensaver credit <code> (tegoed in Dutch): the command is put ready in the prompt, the code is pasted behind it
                          await $.ui.close({ id: PANEEL }).catch(() => null)
                          const f = await $.prompt.fill({ text: tr('/tokensaver tegoed ', '/tokensaver credit '), mode: 'replace' }).catch(() => null)
                          if (!f?.isFilled) $.ui.toast(tr('Typ /tokensaver tegoed en plak je code erachter.', 'Type /tokensaver credit and paste your code after it.'))
                        }}
                      />
                    )}
                  </Box>
                  <Text dimColor>{tr('Meer tegoed bij een groter bedrag', 'More credit for a larger amount')}:{' '}
                    {STAFFEL.filter(([, b]) => b > 0)
                      .map(([v, b]) => `${tr('vanaf', 'from')} $${v} +${Math.round(b * 100)}%`)
                      .join(', ')}
                    .
                  </Text>
                  {tegoedHier.ref && rij('t-ref', tr('Doorverwijzen', 'Refer'), tr(`https://tokensaver.ai/?ref=${tegoedHier.ref} — je krijgt 10% van elke storting als tegoed; verdiend ${usd(tegoedHier.verdiend ?? 0)}${(tegoedHier.wacht ?? 0) > 0 ? `; in afwachting ${usd(tegoedHier.wacht ?? 0)}` : ''}`, `https://tokensaver.ai/?ref=${tegoedHier.ref} — you get 10% of every deposit as credit; earned ${usd(tegoedHier.verdiend ?? 0)}${(tegoedHier.wacht ?? 0) > 0 ? `; pending ${usd(tegoedHier.wacht ?? 0)}` : ''}`))}
                  {(tegoedHier.uitbetaalbaar ?? 0) > 0 && tegoedHier.aanvraag?.status !== 'aangevraagd' && (
                    <Box>
                      <Button
                        key="uitbetaal"
                        label={`${tr('Uitbetaling aanvragen', 'Request payout')} $${tegoedHier.uitbetaalbaar}`}
                        onPress={async () => {
                          const pad = await tegoedPad($)
                          const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'uitbetaal', pad], { timeoutMs: 60_000 }).catch(() => null)
                          const u = r ? leesUitbetaalUit(r.stdout) : { fout: tr('Uitbetaling aanvragen kon niet starten.', 'Requesting a payout could not start.') }
                          if (!('aanvraag' in u)) {
                            $.ui.toast(`tokensaver.ai: ${u.fout}`)
                            return
                          }
                          const aanvraag = u.aanvraag
                          await opTegoed<null>($, x => ({ nieuw: { ...x, aanvraag }, uit: null }))
                          $.ui.toast(tr('Uitbetaling aangevraagd. Na controle hoor je het.', 'Payout requested. You will hear after the review.'))
                        }}
                      />
                    </Box>
                  )}
                  {tegoedHier.aanvraag && rij('t-aanvraag', tr('Uitbetaling', 'Payout'), `$${usd(tegoedHier.aanvraag.usd)} · ${tegoedHier.aanvraag.status === 'aangevraagd' ? tr('aangevraagd', 'requested') : tegoedHier.aanvraag.status === 'goedgekeurd' ? tr('goedgekeurd', 'approved') : tr('geweigerd', 'refused')}`)}
                  {tegoedHier.ref && <Text dimColor>{tr('Uitbetalen kan vanaf $100 vrijgekomen tegoed: hoogstens de helft, na controle.', 'Payout from $100 released credit: at most half, after review.')}</Text>}
                  {rij('t-bijladen', tr('Automatisch bijladen', 'Automatic top-up'), bijladenTekst(tegoedHier.bijladen))}
                  {tegoedHier.bijladen && (
                    <Box>
                      <Button
                        key="bijladen"
                        label={tegoedHier.bijladen.aan ? tr('Bijladen uitzetten', 'Turn top-up off') : tr('Bijladen aanzetten', 'Turn top-up on')}
                        onPress={async () => {
                          const aan = !tegoedHier.bijladen?.aan
                          const pad = await tegoedPad($)
                          const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'stand', pad, aan ? 'aan' : 'uit'], { timeoutMs: 60_000 }).catch(() => null)
                          let o: { aan?: unknown; fout?: unknown } = {}
                          try {
                            o = JSON.parse(r?.stdout.trim() ?? '') as typeof o
                          } catch {
                            o = { fout: tr('Geen antwoord van de server van tokensaver.ai.', 'No answer from the tokensaver.ai server.') }
                          }
                          // off always works here, also without the server: this computer then no longer asks
                          const aanNu = typeof o.aan === 'boolean' ? o.aan : false
                          const zet = typeof o.aan === 'boolean' || !aan
                          const had = await opTegoed<boolean>($, x => {
                            if (!x.bijladen) return { nieuw: null, uit: false }
                            if (!zet) return { nieuw: null, uit: true }
                            const { fout: _weg, ...rest } = x.bijladen

                            return { nieuw: { ...x, bijladen: { ...rest, aan: aanNu } }, uit: true }
                          })
                          if (!had) return
                          if (typeof o.fout === 'string') $.ui.toast(aan ? o.fout : tr(`Uit op deze computer. ${o.fout}`, `Off on this computer. ${o.fout}`))
                          else $.ui.toast(aan ? tr('Automatisch bijladen staat aan.', 'Automatic top-up is on.') : tr('Automatisch bijladen staat uit.', 'Automatic top-up is off.'))
                        }}
                      />
                    </Box>
                  )}
                </Box>
              )}
            </Box>,
          )}
          {groep(tr('Besparen', 'Saving'))}
          {klap(
            'kaart',
            tr('Kaart bij lange bestanden', 'Map of long files'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : isKaartUit ? tr('uit', 'off') : tr('aan', 'on'),
            <Box flexDirection="column">
              <Box>
                <Button key="kaart-aan" {...optie(!isKaartUit, tr('aan', 'on'))} onPress={() => schrijf('kaartuit', '0')} />
                <Button key="kaart-uit" {...optie(isKaartUit, tr('uit', 'off'))} onPress={() => schrijf('kaartuit', '1')} />
              </Box>
              {punten([[tr('Wat het doet', 'What it does'), tr('Claude krijgt van een lang bestand eerst een kaart en de passende stukken.', 'For a long file Claude first gets a map and the parts that fit.')]])}
            </Box>,
          )}
          {klap(
            'warm',
            tr('Cache warmhouden in een pauze', 'Keep the cache warm through a pause'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : warmMax === 0 ? tr('uit', 'off') : tr(`hoogstens ${warmMax} keer`, `at most ${warmMax} ${warmMax === 1 ? 'time' : 'times'}`),
            <Box flexDirection="column">
              <Box>
                {[0, 1, 2, 3, 8, WARM_MEEST].map(n => (
                  <Button key={`warm-${n}`} {...optie(warmMax === n, n === 0 ? tr('uit', 'off') : tr(`${n} keer`, `${n} ${n === 1 ? 'time' : 'times'}`))} onPress={() => schrijf('warmhouden', String(n))} />
                ))}
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('Na een uur stilte wordt de hele chat opnieuw naar de cache geschreven. Vlak daarvoor leest de plugin de chat een keer, zodat het uur opnieuw ingaat: elke lezing houdt de chat bijna een uur langer warm, ' + WARM_MEEST + ' keer is ruim 15 uur.', `After an hour of silence the whole chat is written to the cache again. Just before that the plugin reads the chat once, so the hour starts over: each read keeps the chat warm for almost an hour more, ${WARM_MEEST} times is over 15 hours.`),
                ],
                [
                  tr('Kosten', 'Cost'),
                  tr(`Een lezing kost een tachtigste tot een twintigste van opnieuw schrijven (prijslijst, per model); ook ${WARM_MEEST} lezingen kosten dus minder dan één keer opnieuw schrijven.`, `A read costs an eightieth to a twentieth of writing the chat again (price list, by model), so even ${WARM_MEEST} reads cost less than writing it once.`),
                ],
                [tr('Let op', 'Note'), tr('Kom je niet terug, dan zijn de leesverzoeken voor niets.', 'If you do not come back, the reads were for nothing.')],
                [
                  tr('Hoort erbij', 'Part of it'),
                  tr('Een hulpagent die in de shell op iets wacht, wacht in stukken van 230 seconden, zodat zijn cache van 5 minuten niet verloopt.', 'a subagent waiting for something in the shell waits in steps of 230 seconds, so its 5-minute cache does not lapse.'),
                ],
              ])}
            </Box>,
          )}
          {klap(
            'pauze',
            tr('Samenvatten vlak voor een lange pauze', 'Summarise just before a long pause'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : pauzeNu ? tr('aan (proef)', 'on (trial)') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="pauze-uit" {...optie(!pauzeNu, tr('uit', 'off'))} onPress={() => schrijf('pauzesamen', '0')} />
                <Button key="pauze-aan" {...optie(pauzeNu, tr('aan', 'on'))} onPress={() => schrijf('pauzesamen', '1')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('Staat de cache op het punt te verlopen, en heeft het warmhouden geen lezing meer, dan vat de plugin de chat samen. Het opnieuw schrijven na de pauze is dan het korte verslag, niet de hele chat. Eén keer per pauze.', 'When the cache is about to lapse and keeping warm has no read left, the plugin summarises the chat. Writing it again after the pause is then the short summary, not the whole chat. Once per pause.'),
                ],
                [tr('Kosten', 'Cost'), tr('De samenvatting kost één verzoek; dat is meteen verlies. De winst komt pas als je pas verdergaat nadat de cache verlopen zou zijn.', 'The summary costs one request; that is a loss at once. The gain comes only if you go on after the cache would have lapsed.')],
              ])}
            </Box>,
          )}
          {klap(
            'kortsamen',
            tr('Korte samenvatting met zoeken', 'Short summary with search'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : kortNu ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="kortsamen-uit" {...optie(!kortNu, tr('uit', 'off'))} onPress={() => schrijf('kortsamen', '0')} />
                <Button key="kortsamen-aan" {...optie(kortNu, tr('aan', 'on'))} onPress={() => schrijf('kortsamen', '1')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('Claude Code maakt een veel kortere samenvatting. Het hele gesprek blijft als tekst op je eigen computer staan, en Claude kan daar zelf in zoeken als er iets ontbreekt.', 'Claude Code makes a much shorter summary. The whole conversation stays as text on your own computer, and Claude can search it when something is missing.'),
                ],
                [tr('Wanneer', 'When'), tr('Vanaf de volgende chat, of na opnieuw openen van deze.', 'From the next chat, or after opening this one again.')],
                [tr('Telt mee', 'Counted'), tr('Ja, samen met eerder samenvatten: dat telt alleen mee zolang dit aan staat.', 'Yes, together with compacting earlier: that counts only while this is on.')],
              ])}
            </Box>,
          )}
          {klap(
            'lessenlijst',
            tr('Geleerde lessen', 'Lessons learned'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : lesNu ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="lessen-uit" {...optie(!lesNu, tr('uit', 'off'))} onPress={() => schrijf('lessenlijst', '0')} />
                <Button key="lessen-aan" {...optie(lesNu, tr('aan', 'on'))} onPress={() => schrijf('lessenlijst', '1')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr(
                    'Bij elke korte samenvatting schrijft Claude je lessen op: wat je zelf wilt, de beslissingen van dit project en wat een fout oploste. Ze gaan mee naar elke nieuwe chat. Dit blijft op je eigen computer staan.',
                    'With each short summary Claude writes down your lessons: what you want yourself, the decisions of this project, and what solved an error. They go along into every new chat. This stays on your own computer.',
                  ),
                ],
                [tr('Wanneer', 'When'), tr('Alleen als Korte samenvatting met zoeken ook aan staat.', 'Only when Short summary with search is on too.')],
                [tr('Telt mee', 'Counted'), tr('Nee.', 'No.')],
              ])}
              <Box flexDirection="column" marginTop={1}>
                {lesPaneel === null || lesPaneel.voor.length + lesPaneel.proj.length === 0 ? <Text dimColor>{tr('Nog geen lessen.', 'No lessons yet.')}</Text> : null}
                {[...(lesPaneel?.voor ?? []), ...(lesPaneel?.proj ?? [])].slice(0, 20).map(x => (
                  <Box key={`les-${x.id}`} flexDirection="row" columnGap={2} justifyContent="space-between">
                    <Text>{`${x.id} ${x.tekst}`}</Text>
                    <Button
                      key={`lesweg-${x.id}`}
                      plain
                      label={tr('weg', 'remove')}
                      onPress={async () => {
                        try {
                          await lesWeg($, x.id)
                        } catch (f) {
                          meldVeilig($, 'fout', 'lessen', 'weg', f instanceof Error ? f.message : String(f))
                        }
                        await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                      }}
                    />
                  </Box>
                ))}
                {(lesPaneel?.voor.length ?? 0) + (lesPaneel?.proj.length ?? 0) > 20 ? (
                  <Text dimColor>{tr(`en nog ${(lesPaneel?.voor.length ?? 0) + (lesPaneel?.proj.length ?? 0) - 20}`, `and ${(lesPaneel?.voor.length ?? 0) + (lesPaneel?.proj.length ?? 0) - 20} more`)}</Text>
                ) : null}
              </Box>
            </Box>,
          )}
          {klap(
            'nasamen',
            tr('Korter verder na een samenvatting', 'Shorter restart after a summary'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : naSamenStand > 0 ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="nasamen-uit" {...optie(naSamenStand === 0, tr('uit', 'off'))} onPress={() => schrijf('nasamen', '0')} />
                <Button key="nasamen-aan" {...optie(naSamenStand > 0, tr('aan', 'on'))} onPress={() => schrijf('nasamen', '1')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('Na een samenvatting stuurt Claude Code zijn lijsten van skills en hulpagenten en de eerder gebruikte skills opnieuw mee. De plugin maakt die korter: elke naam blijft staan, de hele tekst staat in een bestand dat Claude kan openen.', 'After a summary Claude Code sends its lists of skills and agent types and the skills used earlier again. The plugin makes them shorter: every name stays, and the whole text is in a file Claude can open.'),
                ],
                [tr('Gemeten', 'Measured'), tr('In 184 proefopdrachten koos Claude met de korte lijst elke keer de juiste skill.', 'In 184 trial tasks Claude picked the right skill every time with the short list.')],
                [tr('Telt mee', 'Counted'), tr('Onder "Korter begin van chat en hulpagent".', 'Under "Shorter start of chat and subagent".')],
              ])}
            </Box>,
          )}
          {klap(
            'beeld',
            tr('Bestand als afbeelding', 'File as image'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : !magBeeld ? tr('niet in je licentie', 'not in your licence') : beeldNu === '1' ? tr('aan, alleen Fable', 'on, Fable only') : beeldNu === '2' ? tr('aan, Fable en Opus', 'on, Fable and Opus') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="beeld-uit" {...optie(beeldNu === '', tr('uit', 'off'))} onPress={() => schrijf('beeld', '0')} />
                <Button key="beeld-fable" {...optie(beeldNu === '1', tr('alleen Fable', 'Fable only'))} onPress={() => schrijf('beeld', '1')} />
                <Button key="beeld-opus" {...optie(beeldNu === '2', tr('Fable en Opus', 'Fable and Opus'))} onPress={() => schrijf('beeld', '2')} />
              </Box>
              <Box>
                <Text dimColor>{tr('Meer als afbeelding: ', 'More as images: ')}</Text>
                <Button key="meer-uit" {...optie(!meerNu, tr('uit', 'off'))} onPress={() => schrijf('beeldmeer', '0')} />
                <Button key="meer-aan" {...optie(meerNu, tr('aan', 'on'))} onPress={() => schrijf('beeldmeer', '1')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr(
                    'Proef. Claude krijgt een lang tekstbestand als afbeelding, wat minder tokens kost; om iets letterlijk over te nemen leest het de regels daarna als tekst. Gemeten op Fable; op Opus niet gemeten. Lange uitvoer van opdrachten en de bewaarde chat na het samenvatten blijven alleen op Fable.',
                    'Trial. Claude gets a long text file as an image, which costs fewer tokens; to copy something exactly it then reads those lines as text. Measured on Fable; not measured on Opus. Long command output and the kept chat after a summary stay on Fable only.',
                  ),
                ],
                [
                  tr('Meer als afbeelding', 'More as images'),
                  tr(
                    'Staat uit tot je het aanzet; werkt alleen als dit onderdeel aan staat. Ook de samenvatting van de chat, een lang antwoord van WebFetch of WebSearch, lange zoekresultaten (Grep), lijsten, zoekresultaten en paginastructuur van koppelingen (MCP) en, bij Fable en Opus, lange uitvoer op Opus komen als afbeelding; dat is niet gemeten en de kans op een verkeerd gelezen teken is groter.',
                    'Off until you turn it on; works only while this part is on. The summary of the chat, a long WebFetch or WebSearch answer, long search hits (Grep), lists, search results and page structure from connectors (MCP) and, with Fable and Opus, long output on Opus come as images too; that was not measured and a misread character is more likely.',
                  ),
                ],
                [
                  tr('Wanneer', 'When'),
                  tr('Geldt vanaf de volgende opdracht; de tool zelf komt in nieuwe chats.', 'Applies from the next command; the tool itself comes in new chats.'),
                ],
                [
                  tr('Let op', 'Note'),
                  tr(
                    'Kan kwaliteit kosten: in een afbeelding kan een teken verkeerd gelezen worden. Dat beperken we: een wijziging in zo\'n bestand gaat pas door nadat Claude de regels als tekst heeft gelezen, en om iets letterlijk over te nemen krijgt het de opdracht dat eerst te doen; een bestand komt alleen als afbeelding als dat duidelijk minder tokens kost; en leest Claude daarna te vaak toch de tekst, dan gaat het onderdeel vanzelf uit.',
                    'It can cost quality: in an image a character can be misread. We limit that: a change to such a file only goes through after Claude has read the lines as text, and to copy something exactly it is told to do that first; a file only comes as an image when that clearly costs fewer tokens; and if Claude then reads the text too often after all, the part switches itself off.',
                  ),
                ],
              ])}
            </Box>,
          )}
          {vs &&
            klap(
              'venster',
              tr('Samenvatten (autocompact)', 'Compacting (autocompact)'),
              isUit ? tr('Claude Code kiest (tokensaver staat uit)', 'Claude Code decides (tokensaver is off)') : vensterNaam(vs.keuze),
              <Box flexDirection="column">
                <Box>
                  {['', '150000', '200000', '300000', '0'].map(w => (
                    <Button
                      key={`venster-${w || 'auto'}`}
                      {...optie(vs.keuze === w, vensterNaam(w))}
                      onPress={async () => {
                        try {
                          await kiesVensterKeuze($, w)
                        } catch {
                          $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
                        }
                        await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                      }}
                    />
                  ))}
                </Box>
                {!['', '150000', '200000', '300000', '0'].includes(vs.keuze) && <Text>{tr(`Eigen getal: ${getal(Number(vs.keuze))}`, `Own number: ${getal(Number(vs.keuze))}`)}</Text>}
                <Text dimColor>{vensterNuTekst(vs)}</Text>
                {punten([
                  [
                    tr('Wat het doet', 'What it does'),
                    tr(
                      "Wordt de chat zo groot, dan vat Claude Code hem samen. Een kleiner venster vat eerder samen: elk verzoek leest dan minder tokens opnieuw en kost minder, maar Claude onthoudt minder letterlijk. Met beeld aan blijft op Fable het stuk van voor het samenvatten als bestand leesbaar.",
                      "When the chat gets this big, Claude Code summarizes it. A smaller window summarizes sooner: each request then reads fewer tokens again and costs less, but Claude remembers less word for word. With image on, the stretch before the summary stays readable as a file on Fable.",
                    ),
                  ],
                  [
                    tr('Automatisch', 'Automatic'),
                    tr('200.000 zolang je tegoed hebt. Heb je in Claude Code zelf een venster gekozen of automatisch samenvatten uitgezet, dan blijft dat zo. Een ander getal: /tokensaver venster 250000. Uitzetten: /tokensaver venster uit.', '200,000 while you have credit. If you chose a window in Claude Code yourself or switched auto-compact off, that stays. Another number: /tokensaver window 250000. To turn it off: /tokensaver window off.'),
                  ],
                  [
                    tr('Besparing', 'Saving'),
                    tr("Wat eerder samenvatten bespaart, telt de plugin alleen als zijn venster eerder samenvat dan Claude Code zelf zou doen, berekend tegen de grens die Claude Code had (bij 'Eerder samengevat').", "What summarizing sooner saves is only counted when the plugin's window summarizes before Claude Code itself would, calculated against the limit Claude Code had (under 'Compacted earlier')."),
                  ],
                  [tr('Nu in deze chat', 'Now in this chat'), tr("De regel 'Nu in deze chat' geeft de cijfers van Claude Code zelf.", "The line 'Now in this chat' gives Claude Code's own figures.")],
                ])}
              </Box>,
            )}
          {groep(tr('Hulpagents', 'Subagents'))}
          {klap(
            'uitbesteden',
            tr('Grotere klussen uit handen geven', 'Hand off bigger jobs'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : isBesteedUit === 'opus' ? tr('aan Opus 5.6', 'to Opus 5.6') : isBesteedUit === 'sonnet' ? tr('aan Sonnet', 'to Sonnet') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="uitbesteden-uit" {...optie(isBesteedUit === '', tr('uit', 'off'))} onPress={() => schrijf('uitbesteden', '')} />
                <Button key="uitbesteden-sonnet" {...optie(isBesteedUit === 'sonnet', tr('aan Sonnet', 'to Sonnet'))} onPress={() => schrijf('uitbesteden', 'sonnet')} />
                <Button key="uitbesteden-opus" {...optie(isBesteedUit === 'opus', tr('aan Opus 5.6', 'to Opus 5.6'))} onPress={() => schrijf('uitbesteden', 'opus')} />
              </Box>
              {isBesteedUit === 'opus' && nu.hulpmodel === 'sonnet' && (
                <Text>{tr('Let op: het model van hulpagents staat op hoogstens Sonnet, dus de klus draait toch op Sonnet.', 'Note: the subagent model is set to at most Sonnet, so the job runs on Sonnet anyway.')}</Text>
              )}
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('De hoofdchat geeft een klus van meer dan een paar stappen aan een hulpagent en controleert zelf de uitkomst.', 'The main chat hands a job of more than a few steps to a subagent and checks the outcome itself.'),
                ],
                [
                  tr('Kosten', 'Cost'),
                  tr('In een proef 33% goedkoper met Sonnet; Opus is daarin niet gemeten en kost per token het dubbele van Sonnet.', 'In a trial 33% cheaper with Sonnet; Opus was not measured there and costs twice as much per token as Sonnet.'),
                ],
                [tr('Wanneer', 'When'), tr('Geldt voor nieuwe chats.', 'Applies to new chats.')],
              ])}
            </Box>,
          )}
          {klap(
            'keten',
            tr('Keten (bèta)', 'Chain (beta)'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : ketenNu ? { zuinig: 'sparing', gewoon: 'normal', altijd: 'always', auto: 'auto' }[ketenNu] : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="keten-uit" {...optie(!ketenNu, tr('uit', 'off'))} onPress={() => schrijf('keten', '0')} />
                <Button key="keten-zuinig" {...optie(ketenNu === 'zuinig', tr('zuinig', 'sparing'))} onPress={() => schrijf('keten', 'zuinig')} />
                <Button key="keten-gewoon" {...optie(ketenNu === 'gewoon', tr('gewoon', 'normal'))} onPress={() => schrijf('keten', 'gewoon')} />
                <Button key="keten-altijd" {...optie(ketenNu === 'altijd', tr('altijd', 'always'))} onPress={() => schrijf('keten', 'altijd')} />
              </Box>
              <Box>
                <Button key="keten-auto" {...optie(ketenNu === 'auto', 'auto')} onPress={() => schrijf('keten', 'auto')} />
              </Box>
              {wachtKeten && <Text dimColor>{tr('Wacht op de tekst van de server; die komt bij de volgende verbinding met tegoed.', 'Waiting for the text from the server; it comes with the next connection while there is credit.')}</Text>}
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr(
                    'Bèta. Het hoofdmodel leest, kiest en keurt; goedkope Haiku-hulpagents schrijven. Vier doen tegelijk het voorwerk en een toets, het hoofdmodel kiest op één beeld, daarna bouwen ze in delen tegelijk tot de toets goed is. Het hoofdmodel keurt alleen wat fout blijft.',
                    'Beta. The main model reads, chooses and judges; cheap Haiku subagents write. Four do the groundwork and a test at once, the main model chooses on one image, then they build in parts at once until the test passes. The main model judges only what still fails.',
                  ),
                ],
                [
                  tr('Standen', 'Modes'),
                  tr(
                    'Zuinig: alleen werk met meerdere bestanden of veel eisen. Gewoon: alles boven een paar regels. Altijd: al het schrijfwerk. Auto: geen vaste grens; het model weegt per klus of de keten loont (losse delen, een toets die het nakijkt, groot genoeg voor vier hulpagents); nog niet gemeten. Het model beoordeelt zelf hoe zwaar het werk is.',
                    'Sparing: only work across several files or many requirements. Normal: anything above a few lines. Always: all writing work. Auto: no fixed threshold; the model weighs per job whether the chain pays (independent parts, a test that checks it, large enough for four subagents); not measured yet. The model judges itself how heavy the work is.',
                  ),
                ],
                [
                  tr('Let op', 'Note'),
                  tr(
                    'Staat de keten aan, dan vervalt de zin van "Uitbesteden" en telt een goedkoper hulpmodel niet als besparing. Telt niet mee in de besparing of de afrekening: een goedkoper model is geen winst van de plugin.',
                    'While the chain is on, the sentence of "Handing work off" is dropped and a cheaper subagent model does not count as a saving. Not counted in the saving or the bill: a cheaper model is no gain of the plugin.',
                  ),
                ],
                [tr('Logboek', 'Log'), tr('Gelogd in keten.jsonl.', 'Logged in keten.jsonl.')],
                [tr('Wanneer', 'When'), tr('Geldt voor nieuwe chats.', 'Applies to new chats.')],
              ])}
            </Box>,
          )}
          {klap(
            'controle',
            tr('Eén controle per bouw', 'One review per build'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : isEenControle === 'auto' ? tr('auto', 'auto') : isEenControle ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="eencontrole-aan" {...optie(isEenControle === '1', tr('aan', 'on'))} onPress={() => schrijf('eencontrole', '1')} />
                <Button key="eencontrole-auto" {...optie(isEenControle === 'auto', 'auto')} onPress={() => schrijf('eencontrole', 'auto')} />
                <Button key="eencontrole-uit" {...optie(!isEenControle, tr('uit', 'off'))} onPress={() => schrijf('eencontrole', '0')} />
              </Box>
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('De hoofdchat plant bij gebouwd werk één onafhankelijke controle in plaats van meerdere achter elkaar.', 'For built work the main chat plans one independent review instead of several in a row.'),
                ],
                [
                  tr('Kosten', 'Cost'),
                  tr('In een proef vond een tweede controle niets meer; tweede en latere controles waren ongeveer $276 per week.', 'In a trial a second review found nothing more; second and later reviews were about $276 a week.'),
                ],
                [tr('Wanneer', 'When'), tr('Geldt voor nieuwe chats; bestaande workflow-scripts veranderen niet.', 'Applies to new chats; existing workflow scripts do not change.')],
                [
                  tr('Auto', 'Auto'),
                  tr(
                    'Claude schat het per bouw zelf in: klein werk met weinig risico krijgt geen aparte controle, gewoon bouwwerk één, en werk met groot risico (geld, beveiliging, gegevens die weg kunnen raken) een tweede erbij. Auto is nog niet gemeten.',
                    'Claude judges it per build: small, low-risk work gets no separate review, normal build work one, and high-risk work (money, security, data that can be lost) a second one. Auto has not been measured yet.',
                  ),
                ],
              ])}
            </Box>,
          )}
          {klap(
            'toernooi',
            tr('Zuinige instructie op denkniveau max', 'Lean instruction at thinking level max'),
            isUit ? tr('uit (tokensaver staat uit)', 'off (tokensaver is off)') : isToernooi ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              <Box>
                <Button key="toernooizin-aan" {...optie(isToernooi, tr('aan', 'on'))} onPress={() => schrijf('toernooizin', '1')} />
                <Button key="toernooizin-uit" {...optie(!isToernooi, tr('uit', 'off'))} onPress={() => schrijf('toernooizin', '0')} />
              </Box>
              {wachtToernooi && <Text dimColor>{tr('Wacht op de tekst van de server; die komt bij de volgende verbinding met tegoed.', 'Waiting for the text from the server; it comes with the next connection while there is credit.')}</Text>}
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr('Staat de hoofdchat op denkniveau max, dan krijgt die een korte extra instructie: zo diep denken als de taak vraagt en alleen schrijven wat nodig is.', 'When the main chat is at thinking level max, it gets a short extra instruction: think only as deeply as the task needs and write only what is needed.'),
                ],
                [
                  tr('Gemeten', 'Measured'),
                  tr('Gemeten op 50 programmeertaken met Opus 5.6 op max (plugin 0.60.5): ruim de helft goedkoper dan met de plugin alleen, en alle 50 opgelost, net als zonder de instructie.', 'Measured on 50 programming tasks with Opus 5.6 at max (plugin 0.60.5): more than half cheaper than with the plugin alone, and all 50 solved, as without the instruction.'),
                ],
                [
                  tr('Alleen op max', 'Only at max'),
                  tr('Op denkniveau middel gaf hij geen meetbare winst; daarom alleen op max.', 'At thinking level medium it gave no measurable gain, so max only.'),
                ],
                [
                  tr('Wanneer', 'When'),
                  tr('Geldt vanaf je volgende bericht; bij het eerste bericht van een chat gaat de plugin uit van het denkniveau van de vorige chat.', 'Applies from your next message; for the first message of a chat the plugin assumes the thinking level of the previous chat.'),
                ],
              ])}
            </Box>,
          )}
          {klap(
            'hulpmodel',
            tr('Model van hulpagents', 'Subagent model'),
            naamModel(nu.hulpmodel),
            <Box flexDirection="column">
              <Box>
                {keuze('hulpmodel', [
                  ['', naamModel('')],
                  ['opus', naamModel('opus')],
                  ['sonnet', naamModel('sonnet')],
                ])}
              </Box>
              {x.dagen > 0 && (
                <Text dimColor>
                  {tr(
                    `Had de laatste ${x.dagen} dagen gescheeld: Sonnet ${usd(x.alsSonnet)}, Opus ${usd(x.alsOpus)} (berekend, API-waarde).`,
                    `Would have saved in the last ${x.dagen} days: Sonnet ${usd(x.alsSonnet)}, Opus ${usd(x.alsOpus)} (calculated, API value).`,
                  )}
                </Text>
              )}
              {punten([[tr('Gemeten', 'Measured'), tr('Nalezen ging in een proef op Sonnet even goed als op Opus; groot werk is niet gemeten.', 'In a trial, reviewing went as well on Sonnet as on Opus; big work was not measured.')]])}
            </Box>,
          )}
          {klap(
            'denk',
            tr('Denkniveau van hulpagents', 'Subagent thinking level'),
            naamDenk(nu.hulpdenken),
            <Box flexDirection="column">
              <Box>
                {keuze('hulpdenken', [
                  ['', naamDenk('')],
                  ['medium', naamDenk('medium')],
                  ['low', naamDenk('low')],
                ])}
              </Box>
              {punten([[tr('Gemeten', 'Measured'), tr('Laag gaf bij korte taken 37% minder uitvoer dan hoog, met dezelfde antwoorden. Zwaar werk is niet getest.', 'On short tasks low gave 37% less output than high, with the same answers. Heavy work was not tested.')]])}
            </Box>,
          )}
          {groep(tr('Overig', 'Other'))}
          {klap(
            'taal',
            'Taal / Language',
            taalNu === 'en' ? 'English' : 'Nederlands',
            <Box flexDirection="column">
              <Box>
                {(
                  [
                    ['nl', 'Nederlands'],
                    ['en', 'English'],
                  ] as const
                ).map(([w, l]) => (
                  <Button
                    key={`taal-${w}`}
                    {...optie(taalNu === w, l)}
                    onPress={async () => {
                      try {
                        await $.fs.write(await taalPad($), w)
                        zetTaal(w)
                        await ververs($).catch(() => false)
                      } catch {
                        $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.'))
                      }
                      await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                    }}
                  />
                ))}
              </Box>
              {punten([
                [
                  tr('Waar het geldt', 'Where it applies'),
                  tr(
                    `De taal van dit paneel, de meldingen en /tokensaver.${isTaalGekozen ? '' : ' Nog niet gekozen: volgt de taal van Claude Code (language in ~/.claude/settings.json), anders Engels.'}`,
                    `The language of this panel, the messages and /tokensaver.${isTaalGekozen ? '' : ' Not chosen yet: follows Claude Code\'s language (language in ~/.claude/settings.json), otherwise English.'}`,
                  ),
                ],
              ])}
            </Box>,
          )}
          {klap(
            'autobijwerken',
            tr('Automatisch bijwerken', 'Automatic updates'),
            isAutoAan ? tr('aan', 'on') : tr('uit', 'off'),
            <Box flexDirection="column">
              {isAutoAan ? <Text>{tr('Claude Code haalt een nieuwe versie zelf op bij het starten.', 'Claude Code fetches a new version itself at startup.')}</Text> : <Box>{autoKnop}</Box>}
              {punten([
                [
                  tr('Wat het doet', 'What it does'),
                  tr(
                    'Zet in je eigen instellingen van Claude Code (~/.claude/settings.json) dat deze plugin bij het starten wordt bijgewerkt. Verder verandert er niets in dat bestand.',
                    'Sets in your own Claude Code settings (~/.claude/settings.json) that this plugin is updated at startup. Nothing else in that file changes.',
                  ),
                ],
                [tr('Uitzetten', 'Turn off'), tr('/plugin, Marketplaces, tokensaver-ai.', '/plugin, Marketplaces, tokensaver-ai.')],
              ])}
            </Box>,
          )}
          {klap(
            'geavanceerd',
            tr('Geavanceerd', 'Advanced'),
            '',
            <Box flexDirection="column">
              {punten([
                [tr('Wat het doet', 'What it does'), tr('Alle instellingen van de tabel voor dit programma en model.', 'All settings of the table for this program and model.')],
                [tr('Wijzigen', 'Changing'), tr('Een wijziging geldt alleen hier; "Terug naar standaard" haalt haar weg.', 'A change applies here only; "Back to default" removes it.')],
              ])}
              {[...new Set(Object.values(instellingen()).map(s => s.groep))].map(g => {
                const sleutels = Object.keys(instellingen()).filter(k => instellingen()[k].groep === g)

                return klap(
                  `adv-${g}`,
                  (({ beeld: tr('Beeld', 'Image'), uitvoer: tr('Uitvoer', 'Output'), samenvatting: tr('Samenvatting', 'Summary'), keten: tr('Keten', 'Chain'), warmhouden: tr('Warmhouden', 'Keep warm'), kaart: tr('Kaart', 'Map'), model: tr('Model', 'Model') } as Record<string, string>)[g] ?? g),
                  tr(`${sleutels.length} ${sleutels.length === 1 ? 'instelling' : 'instellingen'}`, `${sleutels.length} ${sleutels.length === 1 ? 'setting' : 'settings'}`),
                  <Box flexDirection="column">{sleutels.map(k => tabelRij(k))}</Box>,
                )
              })}
            </Box>,
          )}
        </Box>
      )

    if (p.tab === 'delen') {
      // the other accounts' books, and at least two once a second account has left its mark here (it may have no book yet)
      const aantal = Math.max(1 + (await leesSpaarAnderen($).catch(() => [])).length, (await isMeerAccounts($).catch(() => false)) ? 2 : 1)
      const abo = await leesAbo($)
      // Walking every chat folder takes seconds on a full disk, and the panel draws again on every click: the list is kept
      // until this tab is opened again, or for two minutes.
      const dl = zorgDeelLijst($)
      const lijst = dl.chats
      // the accounts: this one by its email, the others by the folder the app keeps their chats in (email from accounts.json, when known)
      const eigenAcc = await eigenAccount($)
      const accEmails = await leesAccounts($)
      const anderAccs = dl.accs.filter(a => a !== eigenAcc.uuid)
      // the merge marks, read per draw (a small file); null when it could not be read: then no marks are drawn
      const samen = (await leesSamen($)) ?? []
      // the chats that work together (LeanMap/koppels.json), read per draw: id8 -> the partner's title, or its id8
      const koppelVan = new Map<string, string>()
      for (const p of await leesKoppels($)) {
        if (typeof p?.a !== 'string' || typeof p?.b !== 'string') continue
        koppelVan.set(p.a.slice(0, 8), p.t || p.b.slice(0, 8))
        koppelVan.set(p.b.slice(0, 8), p.a.slice(0, 8))
      }
      const zoek = deelZoek.trim().toLowerCase()
      const past = (c: Deelchat) => !zoek || `${c.titel} ${c.id8}`.toLowerCase().includes(zoek)
      const anderen = lijst.filter(c => c.isAnder === true && past(c))
      const overig = lijst.filter(c => c.isAnder !== true && past(c))
      // while searching every hit shows; otherwise the first DEEL_KORT until Show all
      const kort = (l: Deelchat[]) => (deelMeer || zoek ? l : l.slice(0, DEEL_KORT))
      // a chat that took part in a merge gets a dim mark; a hover on it reveals one dim line with the merge
      const kiesKnop = (c: Deelchat) => {
        const regel = samenRegel(samen, c.id8)
        const groep = `deel-${c.id8}`
        const partner = koppelVan.get(c.id8)
        const koppelGroep = `deel-koppel-${c.id8}`
        return (
          <Box key={`deel-rij-${c.id8}`} flexDirection="column">
            <Box flexDirection="row">
              <Button
                key={`deel-kies-${c.id8}`}
                {...optie(deelKeuze.has(c.id8), c.titel || c.id8)}
                onPress={async () => {
                  // one chat at a time: a click on another one moves the choice
                  // and at once the second step: a new chat here, or merge with a chat here (not for the chat that is open)
                  const was = deelKeuze.has(c.id8)
                  deelKeuze.clear()
                  if (!was) deelKeuze.add(c.id8)
                  const open8 = (await $.session.id().catch(() => '')).slice(0, 8)
                  deelNeem = !was && c.id8 !== open8 ? { chat: c, stap: 'vraag' } : null
                  await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                }}
              />
              {regel ? <Text dimColor hover={{ scope: groep }}>{' ⧉'}</Text> : null}
              {partner !== undefined ? <Text dimColor hover={{ scope: koppelGroep }}>{' ⇄'}</Text> : null}
            </Box>
            {regel ? (
              <Box display="none" hover={{ scope: groep, display: 'flex' }}>
                <Text dimColor hover={{ scope: groep }}>
                  {regel}
                </Text>
              </Box>
            ) : null}
            {partner !== undefined ? (
              <Box display="none" hover={{ scope: koppelGroep, display: 'flex' }}>
                <Text dimColor hover={{ scope: koppelGroep }}>
                  {tr(`Werkt samen met ${partner}`, `Works together with ${partner}`)}
                </Text>
              </Box>
            ) : null}
          </Box>
        )
      }
      const gekozen = lijst.filter(c => deelKeuze.has(c.id8))
      const uitleg = uitlegRegels(abo)
      // the merge or take-over is written to samengevoegd.json once the prompt is filled (the chat it went into is the open one)
      const klaar = async (text: string, kies: Deelchat[]) => {
        const gevuld = await $.prompt.fill({ text, mode: 'replace' }).then(() => true, () => false)
        if (gevuld && kies.length) await schrijfSamen($, { doel: await $.session.id().catch(() => ''), bronnen: kies.map(c => c.id8), titels: kies.map(c => c.titel || c.id8) })
        deelKeuze.clear()
        deelNeem = null
        deelKoppel = false
        // the new chat is in the list on the next draw
        deelLijst = null
        await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
      }
      // a new empty chat first, so the request does not land in the open one; without one, the request is copied for pasting
      const neem = async (c: Deelchat) => {
        const tekst = neemTekst(c.id8, c.pad) + (deelKoppel ? "\n" + koppelRegel(c) : "")
        // the host takes { id } or { messages } (not {}): an empty list of rows is the new, empty conversation
        const nieuw = await $.session.load({ messages: [] }).then(r => !!r && !r.skip, () => false)
        if (!nieuw) {
          // the desktop app cannot clear its chat, but it opens a new one with the request filled in through its own link
          const geopend = await opent($, tekst)
          if (geopend) deelLijst = null
          deelNeem = null
          deelKoppel = false
          if (!geopend) await $.ui.copy({ text: tekst }).catch(() => null)
          $.ui.toast(geopend ? tr('Nieuwe chat geopend: druk daar op Enter', 'New chat opened: press Enter there') : tr('Gekopieerd: open een nieuwe chat en plak', 'Copied: open a new chat and paste'))
          await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
          return
        }
        await klaar(tekst, [c])
      }
      // the merge into a chat of this account: the open one (doel null) takes the request here; another one is opened first, and when
      // that fails the request is copied for pasting in the open chat
      const samenIn = async (c: Deelchat, doel: Deelchat | null) => {
        const tekst = samenTekst([c]) + (deelKoppel ? "\n" + koppelRegel(c) : "")
        if (doel) {
          const geopend = await $.session.load({ id: sessieNaam(doel.pad) }).then(r => !!r && !r.skip, () => false)
          if (!geopend) {
            deelNeem = null
            deelKoppel = false
            await $.ui.copy({ text: tekst }).catch(() => null)
            $.ui.toast(tr('Gekopieerd: open die chat en plak', 'Copied: open that chat and paste'))
            await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
            return
          }
        }
        await klaar(tekst, [c])
      }
      // a click on a chat (not the open one) asks at once where to continue it
      const nu = await $.session.id().catch(() => '')
      const openId8 = nu.slice(0, 8)
      const neemKeuze = gekozen.length === 1 && gekozen[0]!.id8 !== openId8 ? gekozen[0]! : null
      const vervolg = deelNeem
      const eigen = overig.filter(c => c.id8 !== openId8 && c.id8 !== vervolg?.chat.id8)
      return (
        <Box flexDirection="column">
          {kop}
          {klap(
            'tweede',
            tr('Waarom een tweede abonnement', 'Why a second subscription'),
            '',
            <Box flexDirection="column">
              {uitleg.map((z, i) => (
                <Text key={`tweede-${i}`}>{z}</Text>
              ))}
            </Box>,
          )}
          <Text dimColor>{bronRegel()}</Text>
          <Box marginTop={1} flexDirection="column">
            <Text bold>{tr('Accounts', 'Accounts')}</Text>
            <Text>
              {aantal < 2
                ? tr('Op deze computer is één account.', 'This computer has one account.')
                : tr(`Op deze computer zijn ${aantal} accounts.`, `This computer has ${aantal} accounts.`)}
            </Text>
            {aantal < 2 ? (
              <Button
                key="deel-koppel"
                label={tr('Koppel tweede abo', 'Link a second subscription')}
                onPress={async () => {
                  await $.prompt.fill({ text: '/login', mode: 'replace' }).catch(() => null)
                }}
              />
            ) : null}
            {eigenAcc.email ? <Text>{tr(`Dit account: ${eigenAcc.email}`, `This account: ${eigenAcc.email}`)}</Text> : null}
            {anderAccs.map(a =>
              accEmails[a] ? (
                <Text key={`ander-${a}`}>{tr(`Ander account: ${accEmails[a]}`, `Other account: ${accEmails[a]}`)}</Text>
              ) : (
                <Text key={`ander-${a}`} dimColor>{tr('nog onbekend: open daar één keer een chat', 'not known yet: open one chat there')}</Text>
              ),
            )}
            <Text dimColor>{tr('Wisselen: /login in de terminal, of af- en aanmelden via het menu van de desktop-app.', 'To switch: /login in the terminal, or sign out and back in from the desktop app menu.')}</Text>
          </Box>
          <Box marginTop={1} flexDirection="column">
            <Text bold>{tr('Chats op deze computer', 'Chats on this computer')}</Text>
            <Text dimColor>{dl.zoekt ? tr('De chats worden opgezocht. Dit kan even duren.', 'Looking up the chats. This can take a moment.') : tr('Klik op een chat om hem hier voort te zetten.', 'Click a chat to continue it here.')}</Text>
            {Input ? (
              <Box flexDirection="row" columnGap={1}>
                <Input
                  key="deel-zoek"
                  label={tr('Zoek:', 'Search:')}
                  placeholder={tr('deel van de naam', 'part of the name')}
                  submitLabel={tr('zoeken', 'search')}
                  value={deelZoek}
                  onSubmit={async (value: string) => {
                    deelZoek = String(value ?? '').slice(0, 100)
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
                {zoek ? (
                  <Button
                    key="deel-zoek-weg"
                    dimColor
                    label={tr('wis', 'clear')}
                    onPress={async () => {
                      deelZoek = ''
                      await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                    }}
                  />
                ) : null}
              </Box>
            ) : null}
            {zoek && !dl.zoekt && !anderen.length && !overig.length ? <Text dimColor>{tr('Geen chat met die naam.', 'No chat with that name.')}</Text> : null}
            {anderen.length ? <Text bold>{tr('Van je andere account', 'Of your other account')}</Text> : null}
            {kort(anderen).map(kiesKnop)}
            {anderen.length ? <Text bold>{tr('Van dit account en overige', 'Of this account and others')}</Text> : null}
            {kort(overig).map(kiesKnop)}
            {!zoek && (anderen.length > DEEL_KORT || overig.length > DEEL_KORT) ? (
              <Button
                key="deel-meer"
                dimColor
                label={deelMeer ? tr('Toon minder', 'Show fewer') : tr(`Toon alle ${lijst.length}`, `Show all ${lijst.length}`)}
                onPress={async () => {
                  deelMeer = !deelMeer
                  await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                }}
              />
            ) : null}
          </Box>
          <Box marginTop={1} flexDirection="column">
            {vervolg === null && gekozen.length === 1 && !neemKeuze ? <Text dimColor>{tr('Dit is de chat die open is.', 'This is the chat that is open.')}</Text> : null}
            {vervolg && vervolg.stap === 'vraag' ? (
              <Box flexDirection="column">
                <Text bold>{tr('Waar wil je verder?', 'Where do you want to continue?')}</Text>
                <Button
                  key="deel-samenwerk"
                  label={deelKoppel ? tr('☑ Laat de chats daarna samenwerken', '☑ Let the chats work together from then on') : tr('☐ Laat de chats daarna samenwerken', '☐ Let the chats work together from then on')}
                  onPress={async () => {
                    deelKoppel = !deelKoppel
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
                <Button key="deel-nieuw" variant="primary" label={tr('In een nieuwe chat', 'In a new chat')} onPress={() => neem(vervolg.chat)} />
                <Button
                  key="deel-samen"
                  label={tr('Samenvoegen met een chat van dit account', 'Merge with a chat of this account')}
                  onPress={async () => {
                    deelNeem = { chat: vervolg.chat, stap: 'samen' }
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
                <Button
                  key="deel-terug"
                  dimColor
                  label={tr('Annuleer', 'Cancel')}
                  onPress={async () => {
                    deelNeem = null
                    deelKoppel = false
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
              </Box>
            ) : null}
            {vervolg && vervolg.stap === 'samen' ? (
              <Box flexDirection="column">
                <Text bold>{tr('Samenvoegen met welke chat van dit account?', 'Merge with which chat of this account?')}</Text>
                <Button
                  key="deel-samenwerk"
                  label={deelKoppel ? tr('☑ Laat de chats daarna samenwerken', '☑ Let the chats work together from then on') : tr('☐ Laat de chats daarna samenwerken', '☐ Let the chats work together from then on')}
                  onPress={async () => {
                    deelKoppel = !deelKoppel
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
                <Button key={`deel-doel-${openId8}`} variant="primary" label={tr('Deze chat (open)', 'This chat (open)')} onPress={() => samenIn(vervolg.chat, null)} />
                {kort(eigen).map(c => (
                  <Button key={`deel-doel-${c.id8}`} label={c.titel || c.id8} onPress={() => samenIn(vervolg.chat, c)} />
                ))}
                <Button
                  key="deel-terug"
                  dimColor
                  label={tr('Annuleer', 'Cancel')}
                  onPress={async () => {
                    deelNeem = null
                    deelKoppel = false
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  }}
                />
              </Box>
            ) : null}
            {gekozen.length ? <Text dimColor>{tr('De knop zet het verzoek klaar; je verstuurt het zelf.', 'The button puts the request ready; you send it yourself.')}</Text> : null}
          </Box>
        </Box>
      )
    }

    if (p.tab === 'verbruik') {
      const limieten = await $.session
        .usage()
        .then(u => u.rateLimits.map(l => tr(`${limietNaam(l.kind)} ${l.percentUsed}% gebruikt`, `${limietNaam(l.kind)} ${l.percentUsed}% used`)))
        .catch(() => [] as string[])

      return (
        <Box flexDirection="column">
          {kop}
          {kaartje(
            tr('Hoe je betaalt', 'How you pay'),
            <Box flexDirection="column">
              <Text>{bronTekst(bron, planNu)}</Text>
              {limieten.length > 0 && <Text>{tr(`Limieten van je abonnement nu: ${limieten.join(', ')}.`, `Your subscription limits now: ${limieten.join(', ')}.`)}</Text>}
              {(bron === 'abo' || sb.totaal.abo > 0) && (
                <Text dimColor>
                  {abo.prijsMaand > 0
                    ? abo.usdPerPct > 0
                      ? tr(
                          `Omrekening: $${abo.prijsMaand} per maand is ${usd(perWeek(abo.prijsMaand))} per week; 1% van je weeklimiet is ${usd(abo.usdPerPct)} API-waarde (gemeten).`,
                          `Conversion: $${abo.prijsMaand} a month is ${usd(perWeek(abo.prijsMaand))} a week; 1% of your weekly limit is ${usd(abo.usdPerPct)} API value (measured).`,
                        )
                      : tr(
                          `Omrekening naar je abonnement ($${abo.prijsMaand} per maand) wordt nog gemeten: nog ${Math.max(0, MIN_PUNTEN - (abo.p1 - abo.p0)).toFixed(1)} procentpunt verbruik nodig.`,
                          `Conversion to your subscription ($${abo.prijsMaand} a month) is still being measured: ${Math.max(0, MIN_PUNTEN - (abo.p1 - abo.p0)).toFixed(1)} more percentage points of usage needed.`,
                        )
                    : tr('De prijs van je abonnement is niet bekend.', 'The price of your subscription is not known.')}{' '}
                  {tr('Prijs aanpassen: /tokensaver abonnement 200.', 'Change the price: /tokensaver subscription 200.')}
                </Text>
              )}
              {isAangenomen && <Text dimColor>{aannameTekst(planNu)}</Text>}
            </Box>,
          )}
          {kaartje(
            x.dagen > 0 ? tr(`Verbruik, laatste ${x.dagen} dagen (API-waarde)`, `Usage, last ${x.dagen} days (API value)`) : tr('Verbruik', 'Usage'),
            x.dagen > 0 ? (
              <Box flexDirection="column">
                {rij('v-tot', tr('Totaal', 'Total'), usd(x.usd))}
                {rij('v-hoofd', tr('Hoofdchat', 'Main chat'), usd(x.hoofdUsd))}
                {rij('v-hulp', tr('Hulpagents', 'Subagents'), tr(`${usd(x.hulpUsd)} (waarvan uitvoer ${usd(x.hulpUitUsd)})`, `${usd(x.hulpUsd)} (of which output ${usd(x.hulpUitUsd)})`))}
                {x.aboUsd + x.apiUsd > 0 && rij('v-bron', tr('Herkomst bekend', 'Source known'), tr(`abonnement ${usd(x.aboUsd)}, API ${usd(x.apiUsd)}`, `subscription ${usd(x.aboUsd)}, API ${usd(x.apiUsd)}`))}
              </Box>
            ) : (
              <Text dimColor>{tr('Nog geen cijfers: de plugin telt vanaf nu elk verzoek.', 'No figures yet: the plugin counts every request from now on.')}</Text>
            ),
          )}
          {x.dagen > 0 &&
            klap(
              'model',
              tr(`Model van de hoofdchat, laatste ${x.dagen} dagen`, `Main chat model, last ${x.dagen} days`),
              '',
              <Box flexDirection="column">
                {Object.entries(x.hoofdModel)
                  .sort((p, q) => q[1].usd - p[1].usd)
                  .map(([m, h]) => rij(`hm-${m}`, m.replace(/^claude-/, ''), tr(`${usd(h.usd)} · ${h.n} verzoeken`, `${usd(h.usd)} · ${h.n} requests`)))}
                {rij('hm-niet', tr('Gescheeld door je keuze', 'Saved by your choice'), tr(`${usd(x.hoofdNietFable)} (niet op Fable gedraaid)`, `${usd(x.hoofdNietFable)} (not run on Fable)`))}
                {rij('hm-als', tr('Nog te halen', 'Still to gain'), tr(`${usd(x.hoofdAlsOpus)} (als Fable-chats op Opus 5.6 liepen)`, `${usd(x.hoofdAlsOpus)} (if Fable chats ran on Opus 5.6)`))}
                {punten([
                  [
                    tr('Berekend', 'Calculated'),
                    tr(
                      'dezelfde tokens tegen twee prijzen, API-waarde. Je eigen keuze, nergens bij de besparing geteld. Een ander model schrijft niet dezelfde tokens en vindt niet dezelfde fouten.',
                      'the same tokens at two prices, API value. Your own choice, not counted in the saving anywhere. Another model does not write the same tokens and does not find the same bugs.',
                    ),
                  ],
                ])}
              </Box>,
            )}
          {klap(
            'onderdeel',
            tr('Bespaard per onderdeel (totaal, API-waarde)', 'Saved per part (total, API value)'),
            '',
            <Box flexDirection="column">
              {ONDERDELEN.map(([k, naam]) => rij(`deel-${k}`, tr(naam, ONDERDEEL_EN[k] ?? naam), [usd(sb.totaal.onderdeel[k] ?? 0), deelErbij(k)].filter(Boolean).join(' · ')))}
              {(sb.totaal.schatting[GESCHAT] ?? 0) > 0 && rij('deel-geschat', tr('Lager denkniveau', 'Lower thinking level'), tr(`${usd(sb.totaal.schatting[GESCHAT] ?? 0)} (geschat, nergens meegeteld)`, `${usd(sb.totaal.schatting[GESCHAT] ?? 0)} (estimated, not counted anywhere)`))}
              {(sb.totaal.schatting[GESCHAT_MODEL] ?? 0) > 0 &&
                rij('deel-model', tr('Goedkoper model voor hulpagents (jouw instelling)', 'Cheaper model for subagents (your setting)'), tr(`${usd(sb.totaal.schatting[GESCHAT_MODEL] ?? 0)} (berekend, nergens meegeteld)`, `${usd(sb.totaal.schatting[GESCHAT_MODEL] ?? 0)} (calculated, not counted anywhere)`))}
              {(sb.totaal.schatting[GESCHAT_ZELF] ?? 0) > 0 &&
                rij('deel-zelf', tr('Hulpagent door de AI zelf op goedkoper model', 'Subagent put on a cheaper model by the AI itself'), tr(`${usd(sb.totaal.schatting[GESCHAT_ZELF] ?? 0)} (geschat, nergens meegeteld)`, `${usd(sb.totaal.schatting[GESCHAT_ZELF] ?? 0)} (estimated, not counted anywhere)`))}
              {(sb.totaal.schatting[GESCHAT_FABLE] ?? 0) > 0 &&
                rij(
                  'deel-fable',
                  tr('Van Fable afgehaald', 'Taken off Fable'),
                  tr(
                    `${usd(sb.totaal.schatting[GESCHAT_FABLE] ?? 0)} (berekend, nergens meegeteld; laatste 7 dagen ${usd(sb.week.schatting[GESCHAT_FABLE] ?? 0)})`,
                    `${usd(sb.totaal.schatting[GESCHAT_FABLE] ?? 0)} (calculated, not counted anywhere; last 7 days ${usd(sb.week.schatting[GESCHAT_FABLE] ?? 0)})`,
                  ),
                )}
              {punten([
                ...((sb.totaal.schatting[GESCHAT_FABLE] ?? 0) > 0
                  ? [
                      [
                        tr('Van Fable afgehaald', 'Taken off Fable'),
                        tr(
                          'wat hulpagents op een goedkoper model op Fable hadden gekost terwijl de hoofdchat op Fable liep. Dat verbruik drukt niet meer op je Fable-budget.',
                          'what subagents on a cheaper model would have cost on Fable while the main chat ran on Fable. That usage no longer weighs on your Fable budget.',
                        ),
                      ] as [string, string],
                    ]
                  : []),
                [tr('Niet te tellen', 'Cannot be counted'), tr('een controle per bouw (wat niet gebeurde laat geen spoor na).', 'one review per build (what did not happen leaves no trace).')],
              ])}
            </Box>,
          )}
          {x.modellen.length > 0 &&
            klap(
              'prijzen',
              tr(`Prijzen per miljoen tokens (${PRIJSDATUM})`, `Prices per million tokens (${PRIJSDATUM})`),
              '',
              <Box flexDirection="column">
                {prijsRegels(x.modellen).map(r => (
                  <Text key={`prijs-${r}`} dimColor>
                    {r}
                  </Text>
                ))}
              </Box>,
            )}
        </Box>
      )
    }

    const bedragen: [string, string | RenderChildren][] = []
    if (pvWaar) {
      bedragen.push([
        tr('Waar het verschil per verzoek zit (gemeten)', 'Where the difference per request lies (measured)'),
        <Box flexDirection="column">
          {pvWaar.map(w => (
            <Box key={`waar-${w.k}`}>
              <Box width={44}>
                <Text>{tr(WAAR_NAAM[w.k][0], WAAR_NAAM[w.k][1])}</Text>
              </Box>
              <Text>{`${dollar(w.usd)} · ${tokens(w.voor)} → ${tokens(w.na)} ${tr('tokens per verzoek', 'tokens per request')}`}</Text>
            </Box>
          ))}
          {pvHulp && (
            <Text>
              {tr(`Hulpagents deden ${pvHulp.voor}% van de verzoeken vóór de plugin en ${pvHulp.na}% sindsdien.`, `Subagents made ${pvHulp.voor}% of the requests before the plugin and ${pvHulp.na}% since.`)}
            </Text>
          )}
          <Text>
            {tr(
              'Hetzelfde verschil, opgesplitst naar soort tokens. Op nieuw in de context werken de kaart, ingekorte uitvoer, beeld en warmhouden; op de context eerder samenvatten; op wat de AI schrijft een lager denkniveau. Ander werk verandert ze ook.',
              'The same difference, split by kind of token. The map, shortened output, image reading and keeping the cache warm act on what is new in the context; compacting earlier on the context; a lower thinking level on what the AI writes. Other work changes them too.',
            )}
          </Text>
        </Box>,
      ])
    }
    bedragen.push([
      tr('Live geteld', 'Counted live'),
      tr(
        'tokensaver-techniek is wat tokensaver bij elk verzoek zelf aantoonbaar wegliet (kaart, ingekorte uitvoer, zuinige browser, korter begin, beeld, warmhouden); eerder samenvatten zit erin en is per verzoek berekend. Je instellingen is wat je bespaart doordat je hulpagents een goedkoper model gaf. Het aandeel van tokensaver.ai gaat alleen over de techniek.',
        "tokensaver's technique is what tokensaver itself demonstrably left out with each request (map, shortened output, lean browser, shorter start, image reading, keeping the cache warm); compacting earlier is in it and is calculated per request. Your settings is what you save because you gave subagents a cheaper model. tokensaver.ai's share is only about the technique.",
      ),
    ])
    if (vensterExtra >= 0.005) {
      bedragen.push([
        tr('Eerder samenvatten, achteraf berekend', 'Compacting earlier, calculated afterwards'),
        tr(
          `tokensaver laat een chat eerder samenvatten, zodat elk verzoek een kleinere context meestuurt. Vóór de plugin vatte Claude Code pas samen bij ${drempelTekst(pvRuw) || 'een grotere context'} (gemeten in je eigen chats). Over je chats sinds ${datum(sb.sinds)} is berekend wat elk verzoek met de grotere context meer had gekost, min wat de extra samenvattingen kostten: ${dollar(vensterTerug)}. Daarvan telde de techniek ${dollar(vensterTerug - vensterExtra)} al live; alleen dat deel telt voor het aandeel van tokensaver.ai.`,
          `tokensaver has a chat compacted earlier, so every request sends a smaller context. Before the plugin Claude Code only compacted at ${drempelTekst(pvRuw) || 'a larger context'} (measured in your own chats). Over your chats since ${datum(sb.sinds)} it is calculated what each request would have cost more with the larger context, minus what the extra compactions cost: ${dollar(vensterTerug)}. ${dollar(vensterTerug - vensterExtra)} of that was already counted live in the technique; only that part counts for tokensaver.ai's share.`,
        ),
      ])
    }
    bedragen.push([
      tr('API-waarde', 'API value'),
      tr('wat het via de API had gekost.', 'what it would have cost through the API.'),
    ])
    if (isOmgerekend) {
      bedragen.push([
        tr('"Evenveel als N% van één weeklimiet"', '"As much as N% of one weekly limit"'),
        tr(
          'zoveel van één weeklimiet van je abonnement is dat bedrag. Dat is geen besparingspercentage.',
          'that is how much of one weekly limit of your subscription the amount is. It is not a percentage saved.',
        ),
      ])
    }
    if (erbij(sb.totaal) !== '') {
      bedragen.push([
        tr('Daarnaast, niet meegeteld', 'Besides, not counted'),
        tr(
          `${erbij(sb.totaal).slice(2)}. Geschat: hulpagents die de AI zelf op een goedkoper model zette. Van Fable afgehaald: hulpagents tegen Fable-prijs. Die twee overlappen, dus niet optellen.`,
          `${erbij(sb.totaal).slice(2)}. Estimated: subagents the AI itself put on a cheaper model. Taken off Fable: subagents at Fable's price. Those two overlap, so do not add them up.`,
        ),
      ])
    }
    if (pvTekst) {
      bedragen.push([tr('Kosten per verzoek', 'Cost per request'), `${pvTekst}.`])
      bedragen.push([
        tr('Het grote bedrag', 'The large amount'),
        tr(
          `wat één verzoek gemiddeld kostte in de 3 weken vóór de plugin en sindsdien, maal je verzoeken sindsdien, uit je eigen chats op deze computer, van alle accounts samen (een chatlog zegt niet van welk account het is).${pvVerschil > 0 ? ` Over je ${pvRuw?.na.verzoeken ?? 0} verzoeken sindsdien is dat ${dollar(pvVerschil)} API-waarde minder.` : ''}`,
          `what one request cost on average in the 3 weeks before the plugin and since, times your requests since, from your own chats on this computer, of all accounts together (a chat log does not say which account it is).${pvVerschil > 0 ? ` Over your ${pvRuw?.na.verzoeken ?? 0} requests since, that is ${dollar(pvVerschil)} API value less.` : ''}`,
        ),
      ])
      bedragen.push([
        tr('Rest van het verschil', 'Rest of the difference'),
        tr(
          'wat overblijft na de live getelde en achteraf berekende delen. Daarin zit wat tokensaver per verzoek niet kan tellen (één controle per bouw, de aanwijzingen over hulpagents, een lager denkniveau), maar ook ander werk, kortere chats en wat de AI zelf koos.',
          'what is left after the parts counted live and calculated afterwards. It holds what tokensaver cannot count per request (one review per build, the guidance on subagents, a lower thinking level), but also other work, shorter chats and what the AI chose itself.',
        ),
      ])
      bedragen.push([
        tr('Vergelijking', 'Comparison'),
        tr(
          'Een vergelijking, geen gecontroleerde test: het werk verschilt tussen de twee periodes, en een taak kan meer of minder verzoeken kosten dan vroeger, dus per taak kan het verschil anders uitvallen. Het aandeel van tokensaver.ai gaat er niet over.',
          'A comparison, not a controlled test: the work differs between the two periods, and a task can take more or fewer requests than before, so per task the difference can come out otherwise. tokensaver.ai\'s share is not about it.',
        ),
      ])
    }

    return (
      <Box flexDirection="column">
        {kop}
        {nodeLet}
        {tegoedLet}
        {UITZETBAAR.filter(o => toonMelding(vz.uit[o], dagNu)).map(o => (
          <Box key={`vanzelf-${o}`} flexDirection="column">
            <Text color="warning">
              ⚠ {uitTekst(o, vz.uit[o] as Vanzelf['uit'][string])} {tr('(zet weer aan onder Doet het schade?)', '(turn it back on under Does it do harm?)')}
            </Text>
            <Button
              key={`vanzelf-weg-${o}`}
              plain
              dimColor
              label={tr('✕ Verberg', '✕ Dismiss')}
              onPress={async () => {
                await meldingWeg($, o).catch(() => undefined)
                await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
          </Box>
        ))}
        {kaartje(
          tr(`Bespaard${sb.sinds ? ` sinds ${datum(sb.sinds)}` : ''}`, `Saved${sb.sinds ? ` since ${datum(sb.sinds)}` : ''}`),
          <Box flexDirection="column">
            <Box flexDirection="column">
              <Text size="title" weight="bold" bold color="success">
                {delen(sb.totaal.eigen)[0]}
              </Text>
              <Text dimColor>{[tr('aantoonbaar door tokensaver, live geteld', 'demonstrably by tokensaver, counted live') + ((sb.totaal.onderdeel.venster ?? 0) >= 0.005 ? tr(' (samenvatten berekend)', ' (compacting calculated)') : ''), delen(sb.totaal.eigen)[1]].filter(Boolean).join(' · ')}</Text>
            </Box>
            <Box marginTop={1} flexDirection="column">
              {(
                [
                  ['b-week', tr('Bespaard, laatste 7 dagen', 'Saved, last 7 days'), periode(sb.week, true)],
                  ['b-vandaag', tr('Bespaard vandaag', 'Saved today'), periode(sb.vandaag, false)],
                ] as [string, string, [string, string]][]
              ).map(([k, l, [groot, klein]]) => regel(k, l, klein, groot))}
              {pv && regel('b-perverzoek', tr('Kosten per verzoek', 'Cost per request'), pv.van, pv.kop, 'success')}
            </Box>
          </Box>,
          'success',
        )}
        {klap(
          'bespaard',
          tr('Hoe is dit opgebouwd', 'How this is built up'),
          '',
          <Box flexDirection="column">
            {pv && pvVerschil > 0 && (
              <Box flexDirection="column">
                <Text>{tr('Alle accounts op deze computer samen:', 'All accounts on this computer together:')}</Text>
                {regel('b-zonder', tr('Zonder plugin', 'Without the plugin'), tr('berekend · 100%', 'calculated · 100%'), dollar(pvZonder))}
                {regel('b-betaald', tr('Echt betaald', 'Really paid'), tr(`gemeten · ${vanZonder(pvBetaald)}`, `measured · ${vanZonder(pvBetaald)}`), dollar(pvBetaald))}
                {regel('b-verschil', tr('Verschil', 'Difference'), vanZonder(pvVerschil), dollar(pvVerschil))}
              </Box>
            )}
            <Box marginTop={1} flexDirection="column">
              {spaarRijen.map(([k, l, v, soort]) => (Math.abs(v) < 0.005 ? regel(k, l, '', '–') : regel(k, l, pv && pvVerschil > 0 && !isMeerDanVerschil ? `${soort} · ${vanZonder(v)}` : soort, dollar(v))))}
            </Box>
            {isMeerDanVerschil && (
              <Box marginTop={1}>
                <Text>
                  {tr(
                    'Deze delen zijn samen groter dan het verschil hierboven. Ze zijn per ingreep geteld of berekend; het verschil is een gemiddelde per verzoek. Daarom staat er geen percentage bij.',
                    'Together these parts are larger than the difference above. They are counted or calculated per action; the difference is an average per request. So no percentage is shown.',
                  )}
                </Text>
              </Box>
            )}
            {pv && pvVerschil > 0 && rest >= 0.005 && (
              <Box marginTop={1}>
                <Text>
                  {tr(
                    'Niet geteld: wat tokensaver niet per verzoek kan tellen (zijn aanwijzingen aan de AI, een lager denkniveau), maar ook ander werk en kortere chats. Hoeveel van elk is niet te zeggen.',
                    'Not counted: what tokensaver cannot count per request (its guidance to the AI, a lower thinking level), but also other work and shorter chats. How much of each cannot be told.',
                  )}
                </Text>
              </Box>
            )}
          </Box>,
        )}
        {klap('bedragen', tr('Wat betekenen deze bedragen', 'What these amounts mean'), '', punten(bedragen))}
        {klap(
          'schade',
          tr('Doet het schade?', 'Does it do harm?'),
          '',
          <Box flexDirection="column">
            <Box flexDirection="column">
              {rij('sch-kort', tr('Ingekorte uitvoer', 'Shortened output'), terugTekst(sch.totaal.kort) || tr('nog niet geteld', 'not counted yet'))}
              {UITZETBAAR.map(o => {
                const u = vz.uit[o]
                const g = weekGeld(spaarAlles, o, dagNu, vz.aan[o] ?? '').usd

                return u ? (
                  <Box key={`sch-${o}`}>
                    <Box width={24}>
                      <Text dimColor>{DEELNAAM[o]}</Text>
                    </Box>
                    <Text>{tr(`vanzelf uitgezet op ${datum(u.dag)} `, `switched itself off on ${datum(u.dag)} `)}</Text>
                    <Button
                      key={`weeraan-${o}`}
                      label={tr('Zet weer aan', 'Turn back on')}
                      onPress={async () => {
                        await weerAan($, o).catch(() => $.ui.toast(tr('Omzetten is niet gelukt.', 'The change did not work.')))
                        await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                      }}
                    />
                  </Box>
                ) : (
                  rij(
                    `sch-${o}`,
                    DEELNAAM[o] ?? o,
                    tr(
                      `${g < -0.004 ? `kostte ${dollar(-g)}` : `leverde ${dollar(Math.max(g, 0))} op`} in 7 dagen (API-waarde)${o === 'beeld' && sch.totaal.beeld ? `, ${sch.totaal.beeld.n} keer als beeld gelezen, ${sch.totaal.beeld.terug} keer daarna toch als tekst` : ''}`,
                      `${g < -0.004 ? `cost ${dollar(-g)}` : `saved ${dollar(Math.max(g, 0))}`} in 7 days (API value)${o === 'beeld' && sch.totaal.beeld ? `, read ${sch.totaal.beeld.n} times as images, ${sch.totaal.beeld.terug} times as text after all` : ''}`,
                    ),
                  )
                )
              })}
              {UITZETBAAR.filter(o => vz.uit[o]).map(o => (
                <Text key={`sch-waarom-${o}`}>{uitTekst(o, vz.uit[o] as Vanzelf['uit'][string])}</Text>
              ))}
            </Box>
            {punten([
              [
                tr('Wanneer het vanzelf uitgaat', 'When it switches itself off'),
                tr(
                  `Kost een onderdeel 7 dagen lang per saldo meer dan $0,50, of kijkt de AI na meer dan de helft van de inkortingen toch in de rest, dan gaat het vanzelf uit en krijg je een melding.${sch.sinds ? ` Geteld sinds ${datum(sch.sinds)}.` : ''}`,
                  `If a part costs more than $0.50 on balance over 7 days, or the AI looks into the rest after more than half of the shortenings, it switches itself off and you get a message.${sch.sinds ? ` Counted since ${datum(sch.sinds)}.` : ''}`,
                ),
              ],
            ])}
          </Box>,
        )}
        {klap(
          'terugkijk-klap',
          tr('Terugkijk: wat het in je oude chats had gescheeld', 'Look back: what it would have saved in your past chats'),
          '',
          <Box flexDirection="column">
            {terug ? (
              <Box flexDirection="column">
                <Text>{terugKop(terug)}.</Text>
                {terugRegels(terug).map(([l, r]) => rij(`terug-${l}`, l, r))}
              </Box>
            ) : (
              <Text>{tr('Nog niet berekend. De plugin leest daarvoor je eigen chats van de laatste 7 dagen op deze computer; er gaat niets naar buiten.', 'Not calculated yet. For this the plugin reads your own chats of the last 7 days on this computer; nothing leaves it.')}</Text>
            )}
            <Box>
              <Button
                key="terugkijk"
                label={terugBezig ? tr('Bezig met rekenen…', 'Calculating…') : terug ? tr('Reken opnieuw', 'Calculate again') : tr('Reken terug', 'Calculate back')}
                onPress={async () => {
                  if (terugBezig) return
                  const klaar = rekenTerug($)
                  await update($, paneel, q => ({ ...q, tik: q.tik + 1 }))
                  const t = await klaar
                  await update($, paneel, q => ({ ...q, tik: q.tik + 1, melding: t ? '' : tr('Terugrekenen is niet gelukt (is Node geinstalleerd?).', 'Calculating back did not work (is Node installed?).') }))
                }}
              />
            </Box>
            {terug && punten([[tr('Let op', 'Note'), terugVoorbehoud(terug)]])}
          </Box>,
        )}
        <Box marginTop={1}>
          <Button
            key="ai"
            variant="primary"
            label={p.bezig ? tr('AI denkt na…', 'AI is thinking…') : tr('AI: stel instellingen voor hulpagents voor', 'AI: suggest subagent settings')}
            onPress={async () => {
              if ((await read($, paneel)).bezig) return
              await update($, paneel, q => ({ ...q, bezig: true, advies: null, melding: '' }))
              let advies = null
              try {
                const r = await $.model.complete({ model: waarde<string>('ADVIES_MODEL'), prompt: vraag(x, nu, { model: sb.week.schatting[GESCHAT_MODEL] ?? 0, denk: sb.week.schatting[GESCHAT] ?? 0 }),maxTokens: 600, timeoutMs: 40000 })
                if (r.isAnswered) {
                  const usd = r.usage && r.model ? kosten(volNaam(r.model), { model: volNaam(r.model), ...r.usage }) : null
                  await logRegel($, { k: 'eigen', wat: 'advies', m: logSoort(r.model), ...tokensVan(r.usage), usd: usd === null ? null : r6(usd) })
                }
                if (r.isAnswered) advies = leesAdvies(r.text)
              } catch {
                advies = null
              }
              await update($, paneel, q => ({ ...q, bezig: false, advies, melding: advies ? '' : tr('De AI gaf geen bruikbaar antwoord. Probeer het later opnieuw.', 'The AI gave no usable answer. Try again later.') }))
            }}
          />
        </Box>
        {p.melding !== '' && <Text>{p.melding}</Text>}
        {p.advies && (
          <Box flexDirection="column">
            <Text>
              {tr(`Voorstel van de AI: model ${naamModel(p.advies.hulpmodel)}, denkniveau ${naamDenk(p.advies.hulpdenken)}.`, `The AI's proposal: model ${naamModel(p.advies.hulpmodel)}, thinking level ${naamDenk(p.advies.hulpdenken)}.`)}
            </Text>
            <Text>{p.advies.uitleg}</Text>
            <Text dimColor>{tr('Bedragen in dit voorstel zijn berekend. Er verandert niets tot je op Toepassen drukt.', 'Amounts in this proposal are calculated. Nothing changes until you press Apply.')}</Text>
            <Box>
              <Button
                key="toepassen"
                variant="primary"
                label={tr('Toepassen', 'Apply')}
                onPress={async () => {
                  const a = (await read($, paneel)).advies
                  if (!a) return
                  try {
                    const m = await map($)
                    await $.fs.write(`${m}/LeanMap/hulpmodel`, a.hulpmodel)
                    await $.fs.write(`${m}/LeanMap/hulpdenken`, a.hulpdenken)
                    await update($, paneel, q => ({ ...q, tik: q.tik + 1, advies: null, melding: tr('Toegepast.', 'Applied.') }))
                  } catch {
                    await update($, paneel, q => ({ ...q, melding: tr('Omzetten is niet gelukt.', 'The change did not work.') }))
                  }
                }}
              />
              <Button key="nietdoen" label={tr('Niet doen', 'Do not apply')}
 onPress={async () => void (await update($, paneel, q => ({ ...q, advies: null, melding: '' })))} />
            </Box>
          </Box>
        )}
      </Box>
    )
  })
}
