// The savings books of the other accounts on this computer.
import type { EngineInterface } from 'claude-code'
import { map } from './map'
import { zetPaneel } from './paneelstand'
import { schoonSpaar } from './spaar'
import type { SpaarBoek } from './spaar'
import { spaarPad } from './spaarboek'

// Shared with other files: read and set as anderenStaat.<name>.
export const anderenStaat = {
  // The savings books of the other accounts on this computer (bespaard.json and bespaard-<account>.json, without this account's own),
  // for the one table that compares with the per-request look-back, which is over all accounts too. Never for the credit share.
  // The names are kept for two minutes: LeanMap can hold tens of thousands of files, and listing it on every draw of the pane made
  // every click take over a second. A new session reads them afresh.
  anderenNamen: null as { t: number; m: string; namen: string[] } | null,
  // The books themselves are kept too, and refreshed in the background: a click on the pane never waits for the listing of LeanMap,
  // which took 2 to 2.5 s every two minutes (log book k:'paneel', step 'anderen'). The first draw of a session may miss them; the
  // refresh redraws the pane when it is done.
  anderenBoeken: null as { m: string; boeken: SpaarBoek[] } | null,
  anderenBezig: null as Promise<void> | null,
}

const ANDEREN_HOUD_MS = 120_000
export async function haalSpaarAnderen($: EngineInterface): Promise<SpaarBoek[]> {
  const m = `${await map($)}/LeanMap`
  const zelf = (await spaarPad($)).split('/').pop()
  const nu = await $.clock.now().catch(() => 0)
  if (!anderenStaat.anderenNamen || anderenStaat.anderenNamen.m !== m || nu - anderenStaat.anderenNamen.t > ANDEREN_HOUD_MS || nu < anderenStaat.anderenNamen.t) {
    anderenStaat.anderenNamen = { t: nu, m, namen: (await $.fs.list(m).catch(() => [])).filter(x => x.kind === 'file' && /^bespaard(-a?[0-9a-f]{16})?\.json$/.test(x.name)).map(x => x.name) }
  }
  const namen = anderenStaat.anderenNamen.namen.filter(n => n !== zelf).map(name => ({ name }))
  const uit: SpaarBoek[] = []
  for (const x of namen) {
    try {
      const b = schoonSpaar(JSON.parse(await $.fs.read(`${m}/${x.name}`)) as unknown)
      if (b) uit.push(b)
    } catch {
      // unreadable or busy: left out, the table then holds less, never more
    }
  }
  anderenStaat.anderenBoeken = { m, boeken: uit }

  return uit
}
export async function leesSpaarAnderen($: EngineInterface, wacht = false): Promise<SpaarBoek[]> {
  const m = `${await map($)}/LeanMap`
  const nu = await $.clock.now().catch(() => 0)
  const vers = !!anderenStaat.anderenNamen && anderenStaat.anderenNamen.m === m && nu - anderenStaat.anderenNamen.t <= ANDEREN_HOUD_MS && nu >= anderenStaat.anderenNamen.t
  // the first read of a session (or after the folder changed) is waited on, so the first draw is right; after that only the refresh waits
  if (wacht || !anderenStaat.anderenBoeken || anderenStaat.anderenBoeken.m !== m) return anderenStaat.anderenBezig ? anderenStaat.anderenBezig.then(() => anderenStaat.anderenBoeken?.boeken ?? []) : haalSpaarAnderen($)
  if (!vers && !anderenStaat.anderenBezig) {
    anderenStaat.anderenBezig = haalSpaarAnderen($)
      .then(async () => {
        await zetPaneel($, q => ({ ...q, tik: q.tik + 1 })).catch(() => undefined)
      })
      .catch(() => undefined)
      .finally(() => {
        anderenStaat.anderenBezig = null
      })
  }

  return anderenStaat.anderenBoeken && anderenStaat.anderenBoeken.m === m ? anderenStaat.anderenBoeken.boeken : []
}
