// The hooks on the start and the end of a session, with the clock of ten seconds.
import type { On } from 'claude-code'
import { leesUit, leesVers, zetUit } from './aanuit'
import { bewaarAccount } from './account'
import { eersteStart, perVerzoekBij } from './achteraf'
import { bewaarSpaar } from './afschrijf'
import { anderenStaat, haalSpaarAnderen } from './anderen'
import { ververs, verversTotaal } from './balk'
import { BEELD_NAAM, BEELD_SCHEMA, BEELD_TEKST } from './beeld'
import { beeldwerkStaat, leesBeeld } from './beeldwerk'
import { zetCache5 } from './cache5'
import { chatlijstStaat } from './chatlijst'
import { bewaarLog, logRegel, logRij, ruimLog } from './dagboek'
import { zetZoek } from './gesprek'
import { logInstelling } from './instellog'
import { beginDelen, bewaarKas, kasRij } from './kasboek'
import { KETEN_NAAM, KETEN_SCHEMA, KETEN_TEKST, UITSLAG_NAAM, UITSLAG_SCHEMA, UITSLAG_TEKST } from './keten'
import { ketenStart } from './ketenlog'
import { leesCache5, leesKetenDrempel, leesTabel } from './keuzes'
import { haalKaartje } from './koop'
import { promptRegel, soort as logSoort } from './logboek'
import { map, meldVeilig } from './map'
import { meldMelding, meldStuur, meldingStaat } from './melding'
import { zorgModel } from './model'
import { kijkVersie } from './nieuw'
import { kijkNode, nodeStaat, pythonMetPIL } from './node'
import { openHier } from './open'
import { totStop } from './rij'
import { haalStand, onderhoudTegoed, stuurAf } from './server'
import { t as tr } from './taal'
import { leesTaal } from './taalkeuze'
import { hervat, misschien, misschienDenk } from './toollijst'
import { zetVenster } from './vensterkeus'
import { bewaarBoek } from './verbruik'
import { voegOudeMapSamen } from './verhuis'
import { leesWarm, warmhoudStaat } from './warmhoud'
import { kijkVanzelf } from './weekblik'
import { vraagWelkom, welkomStaat } from './welkom'
import { bewaarSchade, isVanzelfUit, laadVanzelf } from './zelfuit'

export const haakSessie = (on: On): void => {
  on('session.start', async ($, e, next) => totStop(next.signal, async () => {
    anderenStaat.anderenNamen = null
    anderenStaat.anderenBoeken = null
    chatlijstStaat.deelLijst = null
    chatlijstStaat.deelBezig = null
    // read the other accounts' books now, in the background, so the first click on the pane does not wait for the listing of LeanMap
    if (!anderenStaat.anderenBezig) anderenStaat.anderenBezig = haalSpaarAnderen($).then(() => undefined, () => undefined).finally(() => { anderenStaat.anderenBezig = null })
    meldingStaat.meldSurface = String(e.surface ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20)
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
    beeldwerkStaat.beeldAanNu = await leesBeeld($)
    await zorgModel($).catch(() => undefined)
    nodeStaat.pythonVinden = null
    const beeldTool = beeldwerkStaat.beeldAanNu && !(await isVanzelfUit($, 'beeld')) && (await pythonMetPIL($)) !== null
    if (beeldTool) await $.tool.register({ name: BEELD_NAAM, description: BEELD_TEKST, inputSchema: BEELD_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
    const ketenAan = await leesKetenDrempel($)
    if (ketenAan) {
      void ketenStart($, ketenAan)
      await $.tool.register({ name: KETEN_NAAM, description: KETEN_TEKST, inputSchema: KETEN_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
      await $.tool.register({ name: UITSLAG_NAAM, description: UITSLAG_TEKST, inputSchema: UITSLAG_SCHEMA, isReadOnly: true, isDeferred: false }).catch(() => undefined)
    }
    await zetZoek($).catch(f => {
      const tekst = f instanceof Error ? f.message : String(f)
      // a process without a session (the engine says so itself): nothing to search there, and nothing wrong
      if (!/not available in this mode/.test(tekst)) meldVeilig($, 'fout', 'kortsamen', 'aanmelden', tekst)
    })
    const nu = await leesVers($)
    void zetVenster($).catch(() => undefined) // not awaited: the start of a session does not wait for it; off puts back the window there was
    // trial cache5m (cache5.ts): off unless LeanMap/cache5m holds 1; logged at each start while on
    if (await leesCache5($)) {
      const c5 = await zetCache5($, (e as { agentId?: string }).agentId === undefined, await leesWarm($)).catch(() => undefined)
      if (c5) {
        warmhoudStaat.eigen5 = c5.eigen5
        await logRegel($, { k: 'cache5', was: c5.was, gezet: c5.gezet, ...(c5.reden !== '' ? { reden: c5.reden } : {}) })
      }
    }
    await zetUit($, () => nu)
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
        if (welkomStaat.tegoedStart === start) welkomStaat.tegoedStart = null
      })
    welkomStaat.tegoedStart = start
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
      if (later !== (await leesUit($))) {
        await zetUit($, () => later)
        await zetVenster($).catch(() => undefined) // switched in another chat: this process's compaction window follows
      }
      await misschienDenk($).catch(() => undefined)
      await misschien($).catch(() => undefined)
      await bewaarLog($) // the settings are logged at the start of each turn of the main chat, before the requests they apply to
    })

    return next(e)
  }))
  // What is still in memory of the log book goes to disk when the session ends (at most 2 seconds).
  on('session.end', async ($, e, next) => totStop(next.signal, async () => {
    // and what was taken off here goes to the server (tegoed per account), within the same wait
    // counts still on their way in the background (rij.ts) go to disk too
    const kas = kasRij.isBezig()
      ? kasRij.na().then(() => bewaarKas($)).then(() => bewaarBoek($)).then(() => bewaarSpaar($)).catch(() => undefined)
      : undefined
    await Promise.race([Promise.all([kas, bewaarLog($).then(() => logRij.na()), stuurAf($, true).catch(() => undefined), meldStuur($, true).catch(() => undefined)]), $.clock.sleep(2000).catch(() => undefined)])

    return next(e)
  }))
}
