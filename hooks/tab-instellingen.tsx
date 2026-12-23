// The Settings tab of the pane: the switches, one fold per part.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { ververs } from './balk'
import { getal } from './getallen'
import { naamDenk, naamModel } from './instel'
import { lesWeg } from './lesboek'
import { meldVeilig } from './map'
import type { PaneelBouw } from './paneel-bouw'
import type { PaneelGegevens } from './paneel-gegevens'
import { tabelKlap } from './paneel-tabel'
import { tegoedKaart } from './paneel-tegoed'
import { zetPaneel } from './paneelstand'
import { zet } from './schakel'
import { t as tr, zetTaal } from './taal'
import { taalPad } from './taalkeuze'
import { aandeelTekst } from './tegoed'
import { kiesVensterKeuze, vensterNaam, vensterNuTekst } from './vensterkeus'
import { WARM_MEEST } from './warm'

export function tabInstellingen($: EngineInterface, g: PaneelGegevens, b: PaneelBouw) {
  const {
    Box, Text, p, tabel, tegoedHier, isUit, Button, isKaartUit, warmMax, pauzeNu, kortNu, lesNu, lesPaneel, naSamenStand, magBeeld, beeldNu, meerNu, vs,
    isBesteedUit, nu, ketenNu, wachtKeten, isEenControle, isToernooi, wachtToernooi, x, usd, taalNu, isTaalGekozen, isAutoAan, autoKnop,
  } = g
  const { kop, kaartje, klap, optie, schrijf, punten, keuze } = b

  const groep = (naam: string) => (
    <Box key={`groep-${naam}`} marginTop={1}>
      <Text bold dimColor>
        {naam.toUpperCase()}
      </Text>
    </Box>
  )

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
                await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
              }}
            />
          </Box>
          <Text dimColor>{tr('Alles in een keer aan of uit, voor alle chats.', 'Everything on or off at once, for all chats.')}</Text>
        </Box>,
      )}
      {tegoedKaart($, g, b)}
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
                    await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
                    await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
                  await zetPaneel($, q => ({ ...q, tik: q.tik + 1 }))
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
      {tabelKlap($, g, b)}
    </Box>
  )
}
