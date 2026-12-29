// The hooks on the two tools of the chain.
import type { On } from 'claude-code'
import { beeldEnv, beeldKop, leesBeeldUit, padSleutel } from './beeld'
import { telBeeld } from './beeldwerk'
import { KETEN_TOOL, UITSLAGEN, UITSLAG_TOOL, ketenTekst, ketenTelling, leesOplossingen, letterlijk, ontdubbel, stand as ketenStand } from './keten'
import { ketenBron, ketenLog, ketenlogStaat } from './ketenlog'
import { leesKeten } from './keuzes'
import { draadNaam } from './logboek'
import { map, meldVeilig } from './map'
import { modelStaat } from './model'
import { pythonMetPIL } from './node'
import { totStop } from './rij'
import { waarde } from './tabel'

export const haakKeten = (on: On): void => {
  // keten: begin. De keten (bèta): het werk van schrijvers als één dicht beeld. Alleen het beeld-deel telt, als beeld (beeld-tel, actie 'keten').
  // Goedkopere schrijvers tellen nooit, en er wordt niets geboekt of afgerekend (audit B60 bewaakt dat).
  on('tool.run', { tool: KETEN_TOOL }, async ($, e, next) => totStop(next.signal, async () => {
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
    const r = await $.process.run([...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, pad, '1', String(regels), 'dicht', `${m}/LeanMap/beeld-uit`, `keten-${naam}`], { timeoutMs: 60_000, env: beeldEnv(modelStaat.hoofdModelNu) })
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const ms = (await $.clock.now().catch(() => 0)) - start
    const isToetsen = i.toetsen === true
    const basis = { stand: ketenStand(lijst.length), n: lijst.length, uniek: uniek.length, toetsen: isToetsen }
    if (!u) {
      ketenlogStaat.ketenBeurt.leesFout++
      void ketenLog($, { k: 'fout', b: ketenlogStaat.ketenBeurtNr, ...basis, ms, exit: r.exitCode })

      return { deny: `No image could be made (${(r.stderr || r.stdout).trim().slice(-200) || 'python or Pillow missing'}). Read ${pad} with Read.` }
    }
    const lijstTekst = isToetsen ? '' : letterlijk(samen)
    const tekstTokens = Math.ceil(samen.length / waarde<number>('TEKENS_PER_TOKEN', modelStaat.hoofdModelNu))
    const kopTekst =
      `${beeldKop(pad, 1, u)} ${lijst.length} solution${lijst.length > 1 ? 's' : ''}${uniek.length < lijst.length ? ` (${uniek.length} different; equal ones shown once)` : ''}, each under a header "===== OPLOSSING n: naam =====".` +
      (isToetsen ? ' Tests check the work: small misreadings are caught there.' : ' No tests: the exact numbers, strings and signs per line of the image follow as text; trust those over the image.') +
      ' Afterwards report with keten_uitslag.'
    // The image counts as a saving, like beeld: per unique solution, in the same counter and action 'keten'. Only with absolute paths
    // (a Read takes a part back by its path) and while the remembered list stays small; otherwise nothing is counted.
    const telling = ketenTelling(uniek, u.tokens, kopTekst.length, lijstTekst ? ('Exact, per line:\n' + lijstTekst).length : 0, u.volgende, modelStaat.hoofdModelNu)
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
    ketenlogStaat.ketenBeurt.gelezen++
    await ketenLog($, {
      k: 'gelezen',
      b: ketenlogStaat.ketenBeurtNr,
      ...basis,
      tekens: samen.length,
      tekst: tekstTokens,
      tokens: u.tokens,
      lijst: lijstTekst.length,
      lijstTokens: Math.ceil(lijstTekst.length / waarde<number>('TEKENS_PER_TOKEN', modelStaat.hoofdModelNu)),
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
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.keten', next.error.kind, next.error.message ?? '')
    return next(e)
  })
  on('tool.run', { tool: UITSLAG_TOOL }, async ($, e, next) => totStop(next.signal, async () => {
    meldVeilig($, 'actie', 'tool', 'keten_uitslag')
    const i = e as unknown as { gekozen?: unknown; uitslag?: unknown; reden?: unknown }
    if (!(await leesKeten($))) return { deny: 'The chain (keten) is off.' }
    if (typeof i.uitslag !== 'string' || !UITSLAGEN.has(i.uitslag)) return { deny: 'uitslag must be akkoord, verbeterd or afgekeurd.' }
    const gekozen = typeof i.gekozen === 'number' && i.gekozen >= 0 ? Math.floor(i.gekozen) : 0
    await ketenLog($, { k: 'uitslag', b: ketenlogStaat.ketenBeurtNr, uitslag: i.uitslag, gekozen, reden: typeof i.reden === 'string' ? i.reden.slice(0, 200) : '' })

    return { result: 'Noted.' } as never
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.keten', next.error.kind, next.error.message ?? '')
    return next(e)
  })
  // keten: eind
}
