// The hook on shell commands that shortens long output and keeps the whole.
import type { On } from 'claude-code'
import { lees } from './aanuit'
import { uitvoerBeeld } from './beeldwerk'
import { logRegel, reden } from './dagboek'
import { HERHAAL_ZIN, isHerhaling } from './herhaal'
import { tel } from './kasboek'
import { isLezen, kort, slaOver } from './kort'
import { promptRegel } from './logboek'
import { map, meldVeilig } from './map'
import { modelVan } from './model'
import { magHier } from './open'
import { totStop } from './rij'
import { waarde } from './tabel'
import { bewaard, keekTerug, uitGezien } from './uitvoer'
import { inStukken, isWachten } from './wacht'
import { leesWarm } from './warmhoud'
import { telSchade, zelfuitStaat } from './zelfuit'

export const haakUitvoer = (on: On): void => {
  let tip = false
  const eerder = new Map<string, number>() // shortened commands of this chat, to take off a later #full
  const naamVan = new Map<string, string>() // shortened command -> its kept output
  for (const tool of ['Bash', 'PowerShell'] as const)
    on('tool.call', { tool }, async ($, e, next) => totStop(next.signal, async () => {
      // a subagent that only waits: the wait is cut before its five-minute cache lapses (wacht.ts); part of keeping warm
      let isGeknipt = false
      try {
        isGeknipt = tool === 'Bash' && e.agentId !== undefined && isWachten(e.command) && !(await lees($)) && (await leesWarm($)) > 0
      } catch {
        isGeknipt = false
      }
      if (isGeknipt) reden('wacht in stukken', 0)
      const ran = await next(isGeknipt ? { ...e, command: inStukken(e.command) } : e)
      const basis = e.command.replace(/\s*#full\b/, '').trim()
      // #full takes a shortening back: it counts only on a command this chat already got shortened. Written from habit on a first run it does nothing.
      const eigen = slaOver(basis) || (/#full\b/.test(e.command) && eerder.has(basis))
      if (ran.deny === undefined && !ran.isError && typeof ran.result?.stdout === 'string' && !/kaart\.mjs/.test(e.command) && (/LeanMap[\\/]uit/.test(e.command) || (/#full\b/.test(e.command) && eerder.has(basis)))) {
        await tel($, 0, Math.min(ran.result.stdout.length, 30000), 'kort', 'kort-terug') // shown after all
        const n = naamVan.get(basis)
        if (n && /#full\b/.test(e.command)) await keekTerug($, n).catch(() => undefined)
        eerder.delete(basis)
      }
      const lang = typeof ran.result?.stdout === 'string' ? ran.result.stdout.length : 0
      const isZelfUit = !!zelfuitStaat.vanzelf.uit.kort
      const isKnopUit = await lees($)
      if (ran.deny !== undefined || ran.isError || eigen || isZelfUit || isKnopUit || !(await magHier($, 'kort'))) {
        reden(ran.deny !== undefined || ran.isError ? 'fout' : eigen ? 'eigen' : isZelfUit ? 'vanzelf uit' : isKnopUit ? 'knop uit' : 'geen tegoed', lang)

        return ran
      }
      const o = ran.result
      const s = o.stdout
      // the same output this chat already had since its last compaction: one line instead (herhaal.ts)
      if (typeof s === 'string' && !o.isImage && !o.backgroundTaskId && !('persistedOutputPath' in o && o.persistedOutputPath)) {
        const wie = e.agentId ?? ''
        const g = uitGezien.get(wie) ?? new Map<string, number>()
        uitGezien.set(wie, g)
        const fout = typeof o.stderr === 'string' ? o.stderr : ''
        if (isHerhaling(g, s, fout)) {
          const naam = e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)
          const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
          const zin = HERHAAL_ZIN(pad)
          await $.fs.write(pad, fout ? `${s}\n[stderr]\n${fout}` : s)
          reden('herhaald', lang, s.length + fout.length - zin.length)
          await tel($, s.length + fout.length, zin.length, 'kort', 'herhaald')
          eerder.set(basis, s.length)
          bewaard.set(naam, false)
          naamVan.set(basis, naam)
          await telSchade($, 'kort', 1, 0).catch(() => undefined)

          return { result: { ...o, stdout: zin, stderr: '' }, ...(ran.context ? { context: ran.context } : {}) }
        }
      }
      if (typeof s !== 'string' || s.length < waarde<number>('KLEIN_UITVOER') || o.isImage || o.backgroundTaskId || ('persistedOutputPath' in o && o.persistedOutputPath)) {
        reden(lang < waarde<number>('KLEIN_UITVOER') ? 'klein' : 'bewaard', lang)

        return ran
      }
      const lezen = isLezen(e.command)
      const naam = e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)
      const pad = `${(await map($)).replaceAll('\\', '/')}/LeanMap/uit/${naam}.txt`
      const t = kort(s, pad, lezen)
      // One image of the whole output where it fits: for one that would be shortened too, when it costs less than the shortened text.
      if (t === s || s.length <= waarde<number>('BEELD_HEEL_MAX', modelVan(e.agentId))) {
        const beeld = await uitvoerBeeld($, e, o, s, pad, lezen, 0, true, t === s ? {} : { tegen: t.length }).catch(() => null)
        if (beeld) return { result: beeld, ...(ran.context ? { context: ran.context } : {}) } as never
      }
      if (t === s) {
        reden(lezen ? 'lezen' : 'middel', lang)
        if (!lezen || s.length <= waarde<number>('GRENS') || tip) return ran
        tip = true
        const tipZin = 'Long output. Next time cheaper: the map (kaart) of that file first, then only the parts you need.'
        void logRegel($, promptRegel(e.agentId, 'tip-uitvoer', tipZin.length))

        return { ...ran, context: [...(ran.context ?? []), tipZin] }
      }
      await $.fs.write(pad, s)
      reden('ingekort', lang, s.length - t.length)
      await tel($, s.length, t.length, 'kort', 'ingekort')
      eerder.set(basis, s.length)
      bewaard.set(naam, false)
      naamVan.set(basis, naam)
      await telSchade($, 'kort', 1, 0).catch(() => undefined)
      // too long for that: the shortened text as an image
      const stuk = await uitvoerBeeld($, e, o, s, pad, lezen, 0, true, { ingekort: t }).catch(() => null)

      return { result: stuk ?? { ...o, stdout: t }, ...(ran.context ? { context: ran.context } : {}) }
    })).catch(async ($, e, next) => {
      meldVeilig($, 'fout', 'tool.call', next.error.kind, next.error.message ?? '')
      return next(e)
    })
}
