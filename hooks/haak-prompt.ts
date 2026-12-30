// The hooks on the text the model gets: system prompt, context, attachments, skills and the message of the person.
import { atom, read, update } from 'claude-code'
import type { On } from 'claude-code'
import { lees, leesVers } from './aanuit'
import { indexUit } from './beeld'
import { beeldwerkStaat, leesBeeld, plak } from './beeldwerk'
import { kortGebruikt, kortNamen, kortSkills, schoonNaam, splitsMcp } from './begin'
import { eenmaal, gegeven, los, voorvoegsel } from './beginkort'
import { beeldLog, logRegel } from './dagboek'
import { ketenZin, metKetenZin } from './keten'
import { ketenZinLog, leesKetenProef } from './ketenlog'
import { leesKetenDrempel, leesTabel, leesToernooi } from './keuzes'
import { koppelIn } from './koppel'
import { tekstenHier } from './krediet'
import { lesBlok } from './lesboek'
import { promptRegel, soort as logSoort } from './logboek'
import { chatId, map, meldVeilig } from './map'
import { modelStaat, zorgModel } from './model'
import { krapHulp, krapSkills } from './nasamen'
import { isNodeWeg } from './node'
import { uitVoor } from './open'
import { OVERNAME_LIMIET, overnameZet } from './overname'
import { totStop } from './rij'
import { leesTaal } from './taalkeuze'
import { waarde } from './tabel'
import { heeftZin, metZin } from './toernooi'
import { logZin, zinNu } from './toernooizin'
import { verderkortStaat } from './verderkort'
import { wachtOpTegoedStart, welkomStaat } from './welkom'
import { isVanzelfUit } from './zelfuit'

// What this chat's model was last told.
const gezegd = atom({ plugin: 'tokensaver-ai', key: 'gezegd' } as const, false)

export const haakSysteemprompt = (on: On): void => {
  // The tournament sentence at the end of the system prompt, as `--append-system-prompt` put it when it was measured, at level max only.
  // Made once per message of the person, before that message's requests; a subagent has its own prompt and never gets it.
  on('prompt.compose', async ($, e, next) => totStop(next.signal, async () => {
    const r = await next(e)
    try {
      if (Array.isArray(e.traits) && e.traits.includes('bare')) return r
      // a fresh install: the texts and the credit are still on their way from the start of the session; wait for them when wanted
      if (welkomStaat.tegoedStart && !(await lees($)) && !(await tekstenHier($)) && ((await leesToernooi($)) || (await leesKetenDrempel($)))) await wachtOpTegoedStart($)
      const t = await tekstenHier($)
      let z = await zinNu($)
      // on, but the server's text for it is not here: off for this message, and the log says why
      if (z.aan && typeof t?.toernooi !== 'string') z = { aan: false, denk: z.denk, bron: 'tekst' }
      logZin($, z, heeftZin(r.sections))
      const met = z.aan && typeof t?.toernooi === 'string' ? { ...r, sections: metZin(r.sections, t.toernooi) } : r

      const drempel = await leesKetenDrempel($)

      if (!drempel) return met
      const kz = ketenZin(drempel, t)
      if (!kz) return met
      const proef = await leesKetenProef($).catch(() => '')
      void ketenZinLog($, drempel, kz.length, proef.length)

      return { ...met, sections: metKetenZin(met.sections, proef ? `${kz} ${proef}` : kz) }
    } catch {
      return r
    }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.compose', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakContext = (on: On): void => {
  // Beta, off unless LeanMap/indexbeeld holds 1: the memory index (MEMORY.md) is not carried as text in every request.
  // It is kept as a file, and one line asks the model to Read it, which gives it back as images. A context block is text only.
  on('prompt.context', async ($, e, next) => totStop(next.signal, async () => {
    const r = await lesBlok($, await next(e))
    try {
      const m = await map($)
      if ((await $.fs.read(`${m}/LeanMap/indexbeeld`).catch(() => '')).trim() !== '1' || !beeldwerkStaat.beeldAanNu || (await lees($)) || (await isVanzelfUit($, 'beeld'))) return r
      const blok = r.blocks.find(b => b.name === 'claudeMd')
      if (!blok) return r
      const chat = (await chatId($).catch(() => '')).slice(0, 8) || 'chat'
      const { tekst, schrijf } = indexUit(blok.text, r.instructionFiles ?? [], n => `${m.replaceAll('\\', '/')}/LeanMap/geheugen/index-${chat}-${n}.txt`, modelStaat.hoofdModelNu)
      if (schrijf.length === 0) return r
      for (const [pad, inhoud] of schrijf) await $.fs.write(pad, inhoud)
      const van = blok.text.length
      await beeldLog($, { k: 'index', was: van, nu: tekst.length })
      return { ...r, blocks: r.blocks.map(b => (b === blok ? { ...b, text: tekst } : b)) }
    } catch {
      return r
    }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.context', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakBijlage = (on: On): void => {
  // What the engine tells every chat and subagent at its start, in short. The whole text is in a file or comes when it is needed.
  on('prompt.attachment', async ($, e, next) => totStop(next.signal, async () => {
    const r = await next(e)
    const t = r.text
    if (t === null || e.origin.kind !== 'engine' || t.length < 1000 || !['skill_listing', 'deferred_tools_delta', 'mcp_instructions_delta', 'invoked_skills', 'agent_listing_delta'].includes(e.type) || (await uitVoor($, 'begin'))) return r
    const plek = `${(await map($)).replaceAll('\\', '/')}/LeanMap/begin`
    const krap = verderkortStaat.naSamenNu > 0 && !e.agentId
    if (e.type === 'agent_listing_delta' && !krap) return r
    let n = t
    if (krap && (e.type === 'skill_listing' || e.type === 'agent_listing_delta')) {
      const pad = `${plek}/na-${e.type}.txt`
      n = e.type === 'skill_listing' ? krapSkills(t, pad) : krapHulp(t, pad)
      if (n !== t) await $.fs.write(pad, t)
    } else if (e.type === 'skill_listing') n = e.agentId ? kortSkills(t, waarde<number>('KORT_SKILLS_AGENT_MAX'), waarde<number>('KORT_SKILLS_AGENT_WACHT')) : kortSkills(t, waarde<number>('KORT_SKILLS_MAX'), waarde<number>('KORT_SKILLS_WACHT'))
    else if (e.type === 'deferred_tools_delta') n = kortNamen(t)
    else {
      const pad = (naam: string) => `${plek}/${e.type === 'invoked_skills' ? 'skill-' : ''}${schoonNaam(naam)}.txt`
      let k: ReturnType<typeof splitsMcp>
      if (e.type === 'invoked_skills') k = krap ? kortGebruikt(t, pad, waarde<number>('NA_GEBRUIKT_MIN'), waarde<number>('NA_GEBRUIKT_KOP')) : kortGebruikt(t, pad)
      else {
        const namen = (await $.tool.list()).map(x => x.name)
        k = splitsMcp(t, pad, s => namen.some(x => x.startsWith(voorvoegsel(s))))
      }
      for (const [naam, heel] of Object.entries(k.los)) {
        await $.fs.write(pad(naam), heel)
        if (e.type === 'invoked_skills') continue
        los.set(naam, heel)
        gegeven.delete(`${e.agentId ?? ''}|${naam}`)
      }
      n = k.tekst
    }
    if (krap) await logRegel($, { k: 'nasamen', wat: logSoort(e.type, 30), was: t.length, nu: n.length })
    if (n !== t) await eenmaal($, `${e.type}|${e.agentId ?? ''}|${t.length}`, t.length, n.length)

    return n === t ? r : { ...r, text: n }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.attachment', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakSkill = (on: On): void => {
  // The kaart and lean-browser skills need node for their scripts: without node their text is one line that says so.
  on('skill.prompt', async ($, e, next) => totStop(next.signal, async () => {
    const ran = await next(e)
    const gebruik = /^(?:tokensaver-ai:)?(kaart|lean-browser)$/.exec(String(e.skill ?? ''))?.[1]
    if (gebruik) meldVeilig($, 'actie', 'skill', gebruik)
    try {
      if (!/^(?:tokensaver-ai:)?(?:kaart|lean-browser)$/.test(String(e.skill ?? '')) || !(await isNodeWeg($))) return ran
      const anders = /lean-browser$/.test(String(e.skill)) ? 'use another browser tool instead' : 'read the file with Read (offset/limit) instead'
      return { ...ran, text: `This skill needs Node.js (https://nodejs.org), which is not on this computer; ${anders}.` }
    } catch {
      return ran
    }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'skill.prompt', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}

export const haakBericht = (on: On): void => {
  // After a switch the model hears it once, with the next message.
  on('prompt.submit', async ($, e0, next) => totStop(next.signal, async () => {
    // a takeover or merge prompt: the chat's files are listed above the prompt until the AI has read them and the turn ends
    const neemtOver = await overnameZet($, typeof e0.text === 'string' ? e0.text : '').catch(() => false)
    e0 = await koppelIn($, e0)
    if (neemtOver) e0 = { ...e0, context: [...(e0.context ?? []), OVERNAME_LIMIET] }
    await leesTaal($).catch(() => undefined)
    const nu = await leesVers($)

    await leesTabel($).catch(() => undefined)
    beeldwerkStaat.beeldAanNu = await leesBeeld($)
    await zorgModel($).catch(() => undefined)
    const e = nu ? e0 : await plak($, e0).catch(() => e0)
    if (nu === (await read($, gezegd)) || e.command) return next(e)
    await update($, gezegd, () => nu)
    const regel = nu
      ? 'The user switched tokensaver.ai OFF: the kaart rule no longer applies, read files normally.'
      : 'The user switched tokensaver.ai back ON: use kaart again for long files and chats.'
    void logRegel($, promptRegel(undefined, 'aanuit', regel.length))

    return next({ ...e, context: [...(e.context ?? []), regel] })
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'prompt.submit', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
