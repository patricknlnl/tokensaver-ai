// The Usage and prices tab of the pane.
import type { EngineInterface } from 'claude-code'
import { abonnementStaat } from './abonnement'
import { PRIJSDATUM } from './geld'
import { datum } from './getallen'
import { aannameTekst, bronTekst, prijsRegels } from './instel'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { GESCHAT, GESCHAT_FABLE, GESCHAT_MODEL, GESCHAT_ZELF, MIN_PUNTEN, ONDERDELEN, limietNaam, perProcent, perWeek } from './spaar'
import { ONDERDEEL_EN, t as tr } from './taal'

export async function tabVerbruik($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const { sch, beeldTel, vensterTerug, usd, sb, p, Box, Text, bron, abo, isAangenomen, x } = g
  const { tokens, kop, kaartje, rij, klap, punten } = b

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
          <Text>{bronTekst(bron, abonnementStaat.planNu)}</Text>
          {limieten.length > 0 && <Text>{tr(`Limieten van je abonnement nu: ${limieten.join(', ')}.`, `Your subscription limits now: ${limieten.join(', ')}.`)}</Text>}
          {(bron === 'abo' || sb.totaal.abo > 0) && (
            <Text dimColor>
              {abo.prijsMaand > 0
                ? perProcent(abo) > 0
                  ? tr(
                      `Omrekening: $${abo.prijsMaand} per maand is ${usd(perWeek(abo.prijsMaand))} per week; 1% van je weeklimiet is ${usd(perProcent(abo))} API-waarde (${perProcent(abo) > abo.usdPerPct ? 'ondergrens voor je abonnement: op deze computer is minder gemeten, bijvoorbeeld door werk op een andere computer' : 'gemeten'}).`,
                      `Conversion: $${abo.prijsMaand} a month is ${usd(perWeek(abo.prijsMaand))} a week; 1% of your weekly limit is ${usd(perProcent(abo))} API value (${perProcent(abo) > abo.usdPerPct ? 'the least for your plan: less was measured on this computer, for example because you also work on another one' : 'measured'}).`,
                    )
                  : tr(
                      `Omrekening naar je abonnement ($${abo.prijsMaand} per maand) wordt nog gemeten: nog ${Math.max(0, MIN_PUNTEN - (abo.p1 - abo.p0)).toFixed(1)} procentpunt verbruik nodig.`,
                      `Conversion to your subscription ($${abo.prijsMaand} a month) is still being measured: ${Math.max(0, MIN_PUNTEN - (abo.p1 - abo.p0)).toFixed(1)} more percentage points of usage needed.`,
                    )
                : tr('De prijs van je abonnement is niet bekend.', 'The price of your subscription is not known.')}{' '}
              {tr('Prijs aanpassen: /tokensaver abonnement 200.', 'Change the price: /tokensaver subscription 200.')}
            </Text>
          )}
          {isAangenomen && <Text dimColor>{aannameTekst(abonnementStaat.planNu)}</Text>}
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
