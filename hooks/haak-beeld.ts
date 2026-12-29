// The hooks that answer with images: long answers of connectors, Read, and the image tool.
import type { On } from 'claude-code'
import { aanuitStaat, lees } from './aanuit'
import {
  BEELD_TOOL, DWING_KOP, GEHEUGEN, beeldEnv, beeldKop, beeldStand, beeldVoorModel, bekendeTaal, cijferLijst, exacteLijst, leesBeeldUit, loontBeeld,
  magDwingen, padMerk, padSleutel,
} from './beeld'
import { MCP_DOET, MCP_LETTERLIJK, alleenBeeld, beeldwerkStaat, meldTeken, tekstGelezen, telBeeld, uitvoerBeeld } from './beeldwerk'
import { beeldLog, logRegel, reden } from './dagboek'
import { draadNaam, soort as logSoort } from './logboek'
import { chatId, map, meldVeilig } from './map'
import { hulpModel, modelStaat, modelVan } from './model'
import { pythonMetPIL } from './node'
import { webTekst, zoekTekst } from './plak'
import { totStop } from './rij'
import { waarde } from './tabel'
import { extraRonde } from './toollijst'
import { telSchade, zelfuitStaat } from './zelfuit'

export const haakKoppelingBeeld = (on: On): void => {
  // The long text answer of another MCP server's tool (the text of a web page, a document from a connector) as one image, like long
  // command output: same rules, same counting (uitvoerBeeld). Only an MCP tool: for a built-in tool that has run (WebFetch, WebSearch,
  // Agent) the engine reads `result`, which has no place for an image. Not the plugin's own tools, not on an error, not when the answer
  // is not plain text, and not for tools whose answer is used letter by letter in the next call (element refs to click, ids from a
  // list or a search): a misread there acts on the wrong thing. The text is kept in LeanMap/uit for an exact read.
  on('tool.run', async ($, e, next) => totStop(next.signal, async () => {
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
        if (!beeldwerkStaat.beeldAanNu || !beeldwerkStaat.beeldMeerNu || zelfuitStaat.vanzelf.uit.beeld || !beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, false) || (await lees($))) return ran
        const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
        const nu = Math.floor(await $.clock.now())
        const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-tref-${nu}.txt`
        const kort = zoekTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', modelStaat.hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
        if (kort === null || kort.length > t.length * 0.6) return ran
        await $.fs.write(pad, t)
        beeldLog($, { k: 'tref', ...padMerk(pad), tekens: t.length, over: kort.length })

        return { ...ran, result: { ...w.result, content: kort } } as never
      }
      if (tool === 'WebSearch') {
        const w = ran as { deny?: string; isError?: boolean; result?: { results?: unknown } }
        const lijst = w.result?.results
        if (!Array.isArray(lijst) || w.deny !== undefined || w.isError || (e as { agentId?: string }).agentId !== undefined) return ran
        if (!beeldwerkStaat.beeldAanNu || !beeldwerkStaat.beeldMeerNu || zelfuitStaat.vanzelf.uit.beeld || !beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, false) || (await lees($))) return ran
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
        const kort = webTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', modelStaat.hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'), 'WebSearch', exacteLijst(t, true))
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
        if (!beeldwerkStaat.beeldAanNu || !beeldwerkStaat.beeldMeerNu || zelfuitStaat.vanzelf.uit.beeld || !beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, false) || (await lees($))) return ran
        const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
        const nu = Math.floor(await $.clock.now())
        const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-web-${nu}.txt`
        const kort = webTekst(t, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', modelStaat.hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'), 'WebFetch', exacteLijst(t, true))
        if (kort === null || kort.length > t.length * 0.6) return ran
        await $.fs.write(pad, t)
        beeldLog($, { k: 'web', ...padMerk(pad), tekens: t.length, over: kort.length })

        return { ...ran, result: { ...w.result, result: kort } } as never
      }
      if (!tool.startsWith('mcp__') || tool.startsWith('mcp__tokensaver-ai__') || (beeldwerkStaat.beeldMeerNu ? MCP_DOET : MCP_LETTERLIJK).test(tool.replace(/^mcp__.*?__/, ''))) return ran
      const r = ran as { deny?: string; isError?: boolean; text?: unknown; content?: unknown; context?: readonly string[] }
      const s = typeof r.text === 'string' ? r.text : ''
      if (r.deny !== undefined || r.isError || r.content !== undefined || s.length < waarde<number>('KLEIN_UITVOER') || /data:image\/|\[image\]/i.test(s.slice(0, 2000)) || (await lees($))) return ran
      const i = e as unknown as { agentId?: string; tool_use_id?: string }
      const naam = String(i.tool_use_id ?? '').replace(/[^\w-]/g, '').slice(-40)
      if (!naam) return ran
      const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
      // with 'more as images' the links, ids and element refs come along as exact text: those are what a next call uses letter by letter
      const lijst = beeldwerkStaat.beeldMeerNu ? exacteLijst(s) : ''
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
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakLeesBeeld = (on: On): void => {
  // Enforced: a Read of a whole text or code file is answered with images of it (beeld.ts says when not, and in which letters).
  // Whatever goes wrong or does not pay, Read itself answers. At most two drawings at a time: a row of subagents that all read
  // at once must not start a row of Pythons.
  on('tool.run', { tool: 'Read' }, async ($, e, next) => totStop(next.signal, async () => {
    const i = e as unknown as { file_path?: unknown; offset?: unknown; limit?: unknown; pages?: unknown; agentId?: string; tool_use_id: string }
    const pad = typeof i.file_path === 'string' ? i.file_path : ''
    const k = padSleutel(pad)
    if (GEHEUGEN.test(pad)) extraRonde.set(i.agentId ?? '', (extraRonde.get(i.agentId ?? '') ?? 0) + 1)
    const door = async (waarom?: string, meer: Record<string, unknown> = {}) => {
      if (pad) tekstGelezen.add(k)
      if (waarom) await beeldLog($, { k: 'door', ...padMerk(pad), waarom, ...meer })

      return next(e)
    }
    if (aanuitStaat.uitNu || !beeldwerkStaat.beeldAanNu || zelfuitStaat.vanzelf.uit.beeld || !magDwingen(modelStaat.hoofdModelNu, i.agentId !== undefined, i)) return door()
    if (!beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, i.agentId !== undefined, hulpModel.get(i.agentId ?? ''))) return door('model')
    if (tekstGelezen.has(k)) return door('al-tekst')
    const tekst = await $.fs.read(pad).catch(() => null)
    if (typeof tekst !== 'string') return door()
    const totaal = tekst.split('\n').length
    if (tekst.length < waarde<number>('MIN_TEKENS', modelVan(i.agentId))) return door('klein', { regels: totaal, tekens: tekst.length })
    // a misread word shows in a language the model knows well and not in another one: that text stays text
    if (!GEHEUGEN.test(pad) && !bekendeTaal(tekst, pad, modelVan(i.agentId))) return door('taal', { regels: totaal, tekens: tekst.length })
    if (beeldwerkStaat.tekenend >= 2) return door('druk', { regels: totaal })
    const isHulp = i.agentId !== undefined
    const stand = beeldStand(modelStaat.hoofdModelNu, isHulp, hulpModel.get(i.agentId ?? ''))
    const start = await $.clock.now().catch(() => 0)
    beeldwerkStaat.tekenend++
    const r = await $.process.run(
      [...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, pad, '1', String(totaal), stand, `${(await map($)).replaceAll('\\', '/')}/LeanMap/beeld-uit`, i.tool_use_id.replace(/[^\w-]/g, '').slice(-40)],
      { timeoutMs: 30_000, env: beeldEnv(modelVan(i.agentId)) },
    ).finally(() => {
      beeldwerkStaat.tekenend--
    })
    const ms = (await $.clock.now().catch(() => 0)) - start
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const isTekens = r.exitCode === waarde<number>('GEEN_GLYPHS', modelVan(i.agentId))
    if (!u && !isTekens) meldTeken($, 'lezen', r, ms)
    if (!u) return door(isTekens ? 'tekens' : 'fout', { ms, exit: r.exitCode, melding: (r.stderr || r.stdout).trim().slice(-200) })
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
      model: modelStaat.hoofdModelNu,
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
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakBeeldTool = (on: On): void => {
  on('tool.run', { tool: BEELD_TOOL }, async ($, e, next) => totStop(next.signal, async () => {
    meldVeilig($, 'actie', 'tool', 'beeld')
    const i = e as unknown as { path?: unknown; offset?: unknown; limit?: unknown; agentId?: string; tool_use_id: string }
    if (typeof i.path !== 'string' || !i.path) return { deny: 'path is missing' }
    if (zelfuitStaat.vanzelf.uit.beeld) {
      void beeldLog($, { k: 'uit', ...padMerk(i.path) })

      return { deny: 'Reading as images went off by itself (the page of /tokensaver says why). Read the file with Read.' }
    }
    const start = await $.clock.now().catch(() => 0)
    const stand = beeldStand(modelStaat.hoofdModelNu, i.agentId !== undefined, hulpModel.get(i.agentId ?? ''))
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
      if (r.exitCode !== waarde<number>('GEEN_GLYPHS', modelVan(i.agentId))) meldTeken($, 'tool', r, ms)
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
      model: modelStaat.hoofdModelNu,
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
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'tool.beeld', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
