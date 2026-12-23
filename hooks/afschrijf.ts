// Writes the savings book, takes the share off the credit, and tops the credit up.
import type { EngineInterface } from 'claude-code'
import { abonnementStaat, leesAbo, leesBron } from './abonnement'
import { dollar } from './geld'
import { vandaag } from './getallen'
import { koopAdres } from './koop'
import { BIJNA_OP, echtVan, leesTegoedRuw, licentie, opTegoed, tegoedPad, wijzigTegoed } from './krediet'
import { moetBetalen, planVoor } from './licentie'
import { openWeg } from './open'
import { schrijfAls, versieVan } from './schrijf'
import { afTijden, neemStand, serverStaat, stuurAf } from './server'
import { leegSpaar, voegSpaar } from './spaar'
import type { SpaarBoek } from './spaar'
import { leesSpaar, spaarPad, spaarboekStaat } from './spaarboek'
import { t as tr } from './taal'
import { afrekening, echtTegoed, leesBijlaadUit, leesStandUit, leesTegoed, moetAfsturen, moetBijladen, oudOver, saldo, schrijfAf, voegCode } from './tegoed'
import type { StandUit, Tegoed } from './tegoed'

type Geboekt = { voor: number; r: { tegoed: Tegoed; isOp: boolean } }
// Only while something is paid and this plan has to pay: with everything free there is nothing to take off.
async function boekTegoed($: EngineInterface, erbij: SpaarBoek) {
  const l = await licentie($)
  if (!moetBetalen(l, planVoor(await leesBron($).catch(() => ''), abonnementStaat.planNu))) return
  // the abo first: after that nothing is waited for between looking at the credit file and writing it
  const abo = await leesAbo($)
  // nothing saved and nothing cost: no need to open the file
  const los = afrekening(erbij, abo, abonnementStaat.planNu, 0)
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
      const a = afrekening(erbij, abo, abonnementStaat.planNu, ruw.kostOpen ?? 0, oudOver(ruw))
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
  if (r.tegoed.v === 2 && moetAfsturen(r.tegoed, await $.clock.now(), serverStaat.laatstAf, serverStaat.afNietVoor, serverStaat.afGelukt)) void stuurAf($).catch(() => undefined)
  const na = saldo(r.tegoed)
  if (!r.isOp && voor >= BIJNA_OP && na < BIJNA_OP && na > 0) $.ui.toast(tr(`tokensaver.ai: je tegoed is bijna op (nog ${dollar(na)}). Tegoed kopen: ${koopAdres()}`, `tokensaver.ai: your credit is nearly used up (${dollar(na)} left). Buy credit: ${koopAdres()}`))
  if (r.isOp) $.ui.toast(tr(`tokensaver.ai: je tegoed is op: de tokensaver-techniek staat uit. Tegoed kopen: ${koopAdres()}`, `tokensaver.ai: your credit is used up: tokensaver's technique is off. Buy credit: ${koopAdres()}`))
}
// Automatic top-up (tegoed.ts Bijladen): below the threshold the server pays again with the kept card and sends a new code, already
// bound to this computer. Only on credit that node could check (a failed check is no reason to pay), at most once an hour, one at a time.
let bijlaadBezig = false
async function bijlaadZoNodig($: EngineInterface) {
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
export async function bewaarSpaar($: EngineInterface) {
  if (!spaarboekStaat.spaarVuil) return
  const erbij = spaarboekStaat.spaar
  spaarboekStaat.spaar = leegSpaar()
  spaarboekStaat.spaarVuil = false
  const pad = await spaarPad($)
  const v = await versieVan($, pad)
  const oud = await leesSpaar($)
  // not read whole, or written by another chat since the read: the booking stays here and goes with the next write
  if (!oud || !(await schrijfAls($, pad, v, JSON.stringify(voegSpaar(oud, erbij))))) {
    spaarboekStaat.spaar = voegSpaar(erbij, spaarboekStaat.spaar)
    spaarboekStaat.spaarVuil = true

    return
  }
  await boekTegoed($, erbij).catch(() => undefined)
  await bijlaadZoNodig($).catch(() => undefined)
}
