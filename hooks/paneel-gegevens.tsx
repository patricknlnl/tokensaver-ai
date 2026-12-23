// Reads everything the settings pane shows, once per draw, for all its tabs.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { abonnementStaat, leesAbo, leesBron } from './abonnement'
import { leesBeeldTel, leesPV, leesTerug } from './achteraf'
import { leesSpaarAnderen } from './anderen'
import { staatAan, zetAan } from './bijwerk'
import { dollar } from './geld'
import { vandaag } from './getallen'
import { beeld, voegSamen } from './instel'
import { ketenDrempel, ketenZin } from './keten'
import {
  leesBeeldKeuze, leesBeeldMeer, leesBesteedUit, leesDenk, leesEenControle, leesGrens, leesKaartUit, leesPauzeStand, leesToernooi, tabelPaneel,
} from './keuzes'
import { haalKaartje, koop, koopAdres, koopStaat, paneelTikken } from './koop'
import { BIJNA_OP, leesTegoedHier, licentie, tekstenHier } from './krediet'
import { leesLessenBestand } from './lesboek'
import { leesLessenStand } from './lessen'
import { BETALEN_AAN, FUNCTIES, moetBetalen, planVoor } from './licentie'
import { map } from './map'
import { leesNaSamen } from './nasamen'
import { eigenVersie, versiePad } from './nieuw'
import { isNodeWeg } from './node'
import { magHier, openHier } from './open'
import { leesPaneel, paneelMeter, snel, zetPaneel } from './paneelstand'
import { hulpDeel, perVerzoekDelen, perVerzoekTekst, perVerzoekVerschil, vensterTerugUsd, verschilWaar } from './perverzoek'
import { schadeBeeld, voegSchade } from './schade'
import { planPrijs, spaarBeeld, spaarVanaf, voegSpaar } from './spaar'
import { spaarboekStaat, toonSpaar } from './spaarboek'
import { leesKeuze, t as tr, taal } from './taal'
import { leesTaal, taalPad } from './taalkeuze'
import { isWelkom, saldo } from './tegoed'
import { leesKortSamen } from './terugzoek'
import { vensterStand } from './vensterkeus'
import { leesBoek, verbruikStaat } from './verbruik'
import { leesStand, versieTekst } from './versie'
import { leesWarm } from './warmhoud'
import { laadVanzelf, leesSchade, zelfuitStaat } from './zelfuit'

export async function paneelGegevens($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0]) {
  const { Box, Button, Text, Link, Input } = $.ui.resolve(e) as ReturnType<typeof $.ui.resolve> & { Link?: (p: { href: string; label?: string }) => unknown; Input?: (p: { key: string; label?: string; placeholder?: string; submitLabel?: string; value?: string; onSubmit: (value: string) => void }) => unknown }
  const nodeOntbreekt = await isNodeWeg($)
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
  if (!koopStaat.koopTicket) void haalKaartje($) // not waited on in the render: the next render has it
  if (!koopStaat.paneelVerversen) paneelTikken($)
  const meter = await paneelMeter($)
  // all at once: one after the other these small reads took 100 to 400 ms on every click
  const [taalNu, taalRuw, p, isUit, isKaartUit, isBesteedUit, warmMax, isEenControle, toernooiAan, magToernooi, beeldNu, ketenRuw, tekstenNu, magBeeld, grensNu, denkNu, pauzeNu, naSamenStand, kortNu, lesNu, lesPaneel] = await Promise.all([
    leesTaal($).catch(() => taal()),
    taalPad($).then(pad => $.fs.read(pad)).catch(() => ''),
    leesPaneel($),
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
  const boekNu = voegSamen(await leesBoek($), verbruikStaat.teller)
  const x = beeld(boekNu, await vandaag($))
  const sbBoek = voegSpaar(await toonSpaar($), spaarboekStaat.spaar)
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
  const spaarAlles = voegSpaar(await toonSpaar($), spaarboekStaat.spaar)
  const sch = schadeBeeld(voegSchade(await leesSchade($), zelfuitStaat.schade), dagNu)
  const vz = await laadVanzelf($).catch(() => zelfuitStaat.vanzelf)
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
        await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
    BETALEN_AAN && moetBetalen(lic, planVoor(bron, abonnementStaat.planNu))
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
  const isBijnaOp = BETALEN_AAN && !isDicht && tegoedNu > 0 && tegoedNu < BIJNA_OP && moetBetalen(lic, planVoor(bron, abonnementStaat.planNu))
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
  // the plan's price is assumed: said beside every explanation of the charge, and only when there is one
  const isAangenomen = BETALEN_AAN && bron === 'abo' && planPrijs(abonnementStaat.planNu).isAangenomen && moetBetalen(lic, planVoor(bron, abonnementStaat.planNu))

  return {
    Box, Text, p, tabel, tegoedHier, isUit, Button, isKaartUit, warmMax, pauzeNu, kortNu, lesNu, lesPaneel, naSamenStand, magBeeld, beeldNu, meerNu, vs,
    isBesteedUit, nu, ketenNu, wachtKeten, isEenControle, isToernooi, wachtToernooi, x, usd, taalNu, isTaalGekozen, isAutoAan, autoKnop, Input, sch,
    beeldTel, vensterTerug, sb, bron, abo, isAangenomen, pv, pvVerschil, sbAlle, pvWaar, pvHulp, vensterExtra, pvRuw, pvTekst, nodeLet, tegoedLet, vz,
    dagNu, pvZonder, vanZonder, pvBetaald, spaarAlles, terug, lic, tegoedNu, welkomNu, koopKnop, dezeVersie, tegoedKop, nieuweVersie,
  }
}

export type PaneelGegevens = Awaited<ReturnType<typeof paneelGegevens>>
