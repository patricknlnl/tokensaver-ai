// The Overview tab of the pane: what was saved, how that is built up, and the suggestion of the AI.
import type { EngineInterface, RenderChildren } from 'claude-code'
import { achterafStaat, rekenTerug } from './achteraf'
import { logRegel } from './dagboek'
import { dollar, kosten, volNaam } from './geld'
import { datum } from './getallen'
import { leesAdvies, naamDenk, naamModel, vraag } from './instel'
import { r6, soort as logSoort, tokensVan } from './logboek'
import { map } from './map'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { leesPaneel, zetPaneel } from './paneelstand'
import { drempelTekst } from './perverzoek'
import { terugKop, terugRegels, terugVoorbehoud } from './rapport'
import { UITZETBAAR, terugTekst, toonMelding, uitTekst, weekGeld } from './schade'
import type { Vanzelf } from './schade'
import { GESCHAT, GESCHAT_FABLE, GESCHAT_MODEL, GESCHAT_ZELF, aboWaarde } from './spaar'
import type { Herkomst, Tijdvak } from './spaar'
import { t as tr } from './taal'
import { waarde } from './tabel'
import { meldingWeg, weerAan } from './zelfuit'

export function tabOverzicht($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const {
    taalNu, abo, pv, pvVerschil, sbAlle, sb, vensterTerug, Box, Text, pvWaar, pvHulp, vensterExtra, pvRuw, pvTekst, nodeLet, tegoedLet, vz, dagNu,
    Button, pvZonder, vanZonder, pvBetaald, sch, spaarAlles, terug, p, x, nu,
  } = g
  const { tokens, kop, kaartje, klap, punten, rij } = b

  const DEELNAAM: Record<string, string> =
    taalNu === 'en' ? { kaart: 'Map', kort: 'Shortening output', warm: 'Keeping cache warm', pauze: 'Summarising before a pause', beeld: 'File as image' } : { kaart: 'Kaart', kort: 'Uitvoer inkorten', warm: 'Cache warmhouden', pauze: 'Samenvatten voor een pauze', beeld: 'Bestand als afbeelding' }
  // One amount, in the money really paid: API dollars, or the subscription's share once it is measured.
  const plus = (p: Herkomst, q: Herkomst): Herkomst => ({ api: p.api + q.api, abo: p.abo + q.abo, onbekend: p.onbekend + q.onbekend })
  const isOmgerekend = aboWaarde(abo, 1) !== null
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
    // also when it cost money: without its row the others would not add up to the difference
    ...(Math.abs(vensterRij) >= 0.005 ? [['b-venster', tr('Door eerder samenvatten', 'By compacting earlier'), vensterRij, tr('berekend', 'calculated')] as [string, string, number, string]] : []),
    ...(rest >= 0.005 ? [['b-rest', tr('Rest van het verschil', 'Rest of the difference'), rest, tr('niet geteld', 'not counted')] as [string, string, number, string]] : []),
  ]
  const WAAR_NAAM: Record<'nieuw' | 'uit' | 'lees', [string, string]> = {
    nieuw: ['Nieuw in de context (cache schrijven)', 'New in the context (cache writes)'],
    uit: ['Wat de AI schrijft, ook denkwerk', 'What the AI writes, thinking included'],
    lees: ['De context bij elk verzoek (cache lezen)', 'The context with each request (cache reads)'],
  }
  // what is estimated or calculated, beside the counted amount, never added to it (a subagent can be in both: no sum)
  const erbij = (t: Tijdvak) => {
    const g = (t.schatting[GESCHAT] ?? 0) + (t.schatting[GESCHAT_ZELF] ?? 0)
    const f = t.schatting[GESCHAT_FABLE] ?? 0

    return `${g >= 0.005 ? tr(`; geschat ${dollar(g)}`, `; estimated ${dollar(g)}`) : ''}${f >= 0.005 ? tr(`; van Fable afgehaald ${dollar(f)}`, `; taken off Fable ${dollar(f)}`) : ''}`
  }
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
              await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
            <Text dimColor>{[tr('aantoonbaar door tokensaver, live geteld', 'demonstrably by tokensaver, counted live') + (Math.abs(sb.totaal.onderdeel.venster ?? 0) >= 0.005 ? tr(' (samenvatten berekend)', ' (compacting calculated)') : ''), delen(sb.totaal.eigen)[1]].filter(Boolean).join(' · ')}</Text>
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
                      await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
              label={achterafStaat.terugBezig ? tr('Bezig met rekenen…', 'Calculating…') : terug ? tr('Reken opnieuw', 'Calculate again') : tr('Reken terug', 'Calculate back')}
              onPress={async () => {
                if (achterafStaat.terugBezig) return
                const klaar = rekenTerug($)
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
                const t = await klaar
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1, melding: t ? '' : tr('Terugrekenen is niet gelukt (is Node geinstalleerd?).', 'Calculating back did not work (is Node installed?).') }))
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
            if ((await leesPaneel($)).bezig) return
            await zetPaneel($, q => ({ ...q, bezig: true, advies: null, melding: '' }))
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
            await zetPaneel($, q => ({ ...q, bezig: false, advies, melding: advies ? '' : tr('De AI gaf geen bruikbaar antwoord. Probeer het later opnieuw.', 'The AI gave no usable answer. Try again later.') }))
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
                const a = (await leesPaneel($)).advies
                if (!a) return
                try {
                  const m = await map($)
                  await $.fs.write(`${m}/LeanMap/hulpmodel`, a.hulpmodel)
                  await $.fs.write(`${m}/LeanMap/hulpdenken`, a.hulpdenken)
                  await zetPaneel($, q => ({ ...q, tik: q.tik + 1, advies: null, melding: tr('Toegepast.', 'Applied.') }))
                } catch {
                  await zetPaneel($, q => ({ ...q, melding: tr('Omzetten is niet gelukt.', 'The change did not work.') }))
                }
              }}
            />
            <Button key="nietdoen" label={tr('Niet doen', 'Do not apply')}
onPress={async () => void (await zetPaneel($, q => ({ ...q, advies: null, melding: '' })))} />
          </Box>
        </Box>
      )}
    </Box>
  )
}
