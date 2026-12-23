// Talks to the tokensaver.ai server about the balance: asks it, and sends what was taken off here.
import type { EngineInterface } from 'claude-code'
import { eigen } from './account'
import { vandaag } from './getallen'
import { leesTegoedHier, leesTegoedRuw, tegoedPad, wijzigTegoed } from './krediet'
import { BETALEN_AAN } from './licentie'
import { map } from './map'
import { eigenVersie } from './nieuw'
import { openWeg } from './open'
import { GESCHAT, GESCHAT_FABLE, GESCHAT_MODEL, GESCHAT_ZELF, ONDERDELEN, spaarBeeld, voegSpaar } from './spaar'
import { spaarboekStaat, toonSpaar } from './spaarboek'
import { t as tr } from './taal'
import { AF_WACHT, leesStandUit, leesTegoed, moetAfsturen, naarV2, pasStandToe } from './tegoed'
import type { StandFout, StandUit, Tegoed } from './tegoed'

// Shared with other files: read and set as serverStaat.<name>.
export const serverStaat = {
  // Credit per account (tegoed.ts v2): the balance lives at the server. At the start of a session the plugin asks it (not waiting for
  // it); a v1 file is first moved to the account once (/tegoed/migreer) and kept as tegoed.v1.json. As long as the server does not know
  // these routes (404, or no connection while there is no v2 balance yet) nothing changes: the v1 file keeps working as before.
  laatstAf: 0,
  /** Until when the server said to wait after it refused a send for being too soon (429 with wacht, in seconds). */
  afNietVoor: 0,
  /** The last send the server took (ms): it takes one per computer every AF_WACHT. */
  afGelukt: 0,
}

/** The last send and the server's wait, shared by every chat on this computer: the server counts per computer, and with ten chats
 * open each keeping its own wait still sent ten times as often (10 Dec: 1018 refusals on 0.61.8). */
async function afTijdPad($: EngineInterface) {
  return `${await map($)}/LeanMap/tegoed-af${await eigen($)}.json`
}
export async function afTijden($: EngineInterface) {
  try {
    const j = JSON.parse(await $.fs.read(await afTijdPad($))) as { laatst?: unknown; nietVoor?: unknown }
    const nu = await $.clock.now()
    if (typeof j.laatst === 'number') serverStaat.laatstAf = Math.max(serverStaat.laatstAf, Math.min(j.laatst, nu))
    if (typeof j.nietVoor === 'number') serverStaat.afNietVoor = Math.max(serverStaat.afNietVoor, Math.min(j.nietVoor, nu + 3600_000))
    if (typeof j.gelukt === 'number') serverStaat.afGelukt = Math.max(serverStaat.afGelukt, Math.min(j.gelukt, nu))
  } catch {}
}
async function bewaarAfTijden($: EngineInterface) {
  return $.fs.write(await afTijdPad($), JSON.stringify({ laatst: serverStaat.laatstAf, nietVoor: serverStaat.afNietVoor, gelukt: serverStaat.afGelukt })).catch(() => undefined)
}
let standBezig = false
let verlopenGemeld = false
let teVeelGemeld = false
/** Runs hooks/tegoed.mjs with a v2 command and reads its stand line; no answer counts as no connection. */
// An argument may be a list (flattened here): a call that passes $ may not use a spread argument.
export async function tegoedNode($: EngineInterface, ...args: (string | string[])[]): Promise<StandUit | StandFout> {
  const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, ...args.flat()], { timeoutMs: 60_000 }).catch(() => null)

  return leesStandUit(r?.stdout ?? '')
}
// The Overview tab's numbers go with the balance check, for the owner's dashboard: numbers and the version only (no names, paths or
// text), as base64url JSON in one argument (safe on a Windows command line). Whatever fails here, the check goes without them.
export async function overzichtArg($: EngineInterface): Promise<string[]> {
  try {
    const sb = spaarBeeld(voegSpaar(await toonSpaar($), spaarboekStaat.spaar), await vandaag($))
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
export async function neemStand($: EngineInterface, u: StandUit, extra: (t: Tegoed) => Tegoed = x => x) {
  await wijzigTegoed($, ruw => extra(pasStandToe(ruw, u)))
  openWeg()
  verlopenGemeld = false
}
function meldFout($: EngineInterface, u: StandFout) {
  if (u.teVeel && !teVeelGemeld) {
    teVeelGemeld = true
    $.ui.toast(`tokensaver.ai: ${u.fout}`)
  }
}
/** The balance from the server (settling what was taken off here); the first time also the move of a v1 file. */
export async function haalStand($: EngineInterface) {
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
async function meldVerlopen($: EngineInterface) {
  const t = await leesTegoedHier($)
  if (t.v !== 2 || !t.verlopen || verlopenGemeld) return
  verlopenGemeld = true
  $.ui.toast(tr('tokensaver.ai: even verbinding nodig met de server van tokensaver.ai voor je tegoed; tot dan staan alleen de gratis onderdelen aan.', 'tokensaver.ai: a connection with the tokensaver.ai server is needed for your credit; until then only the free features are on.'))
}
/** Sends what was taken off here (v2). On failure it stays in lokaalAf and goes with the next send (the n makes it count once). At the
 * end of a session a refusal for being too soon (429) is settled through /tegoed/stand instead, which has no such limit. */
export async function stuurAf($: EngineInterface, einde = false) {
  const t = await leesTegoedRuw($)
  if (t.v !== 2 || !t.stand || !((t.lokaalAf ?? 0) > 0)) return
  const pad = await tegoedPad($)
  await afTijden($)
  const nu = await $.clock.now()
  // at the end, inside the server's wait (another chat sent just now): settle through /tegoed/stand at once, without a refused send
  if (einde && (nu < serverStaat.afNietVoor || nu - serverStaat.afGelukt < AF_WACHT)) {
    const w = await tegoedNode($, 'tegoedstand', pad, await vandaag($), await overzichtArg($))
    if (w.stand !== undefined) await neemStand($, w as StandUit)
    return
  }
  serverStaat.laatstAf = nu
  await bewaarAfTijden($)
  const u = await tegoedNode($, 'af', pad, await vandaag($))
  if (u.stand !== undefined) {
    serverStaat.afGelukt = serverStaat.laatstAf
    await bewaarAfTijden($)
    await neemStand($, u as StandUit)
  }
  else if ((u as StandFout).wacht !== undefined) {
    serverStaat.afNietVoor = serverStaat.laatstAf + Math.max(0, Math.min((u as StandFout).wacht as number, 3600)) * 1000
    await bewaarAfTijden($)
  }
  if (u.stand === undefined && einde && (u as StandFout).wacht !== undefined) {
    const w = await tegoedNode($, 'tegoedstand', pad, await vandaag($), await overzichtArg($))
    if (w.stand !== undefined) await neemStand($, w as StandUit)
  }
}
/** Every round of the clock: send on when due; an expired proof asks the balance again (at most every AF_WACHT, as stuurAf). */
export async function onderhoudTegoed($: EngineInterface) {
  const t = await leesTegoedHier($)
  if (t.v !== 2) return
  const nu = await $.clock.now()
  if ((t.lokaalAf ?? 0) > 0) await afTijden($)
  if (moetAfsturen(t, nu, serverStaat.laatstAf, serverStaat.afNietVoor, serverStaat.afGelukt)) return stuurAf($)
  if (t.verlopen && nu - serverStaat.laatstAf >= 5 * 60_000) {
    serverStaat.laatstAf = nu
    await haalStand($)
  }
}
