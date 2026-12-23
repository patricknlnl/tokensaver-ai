// Reads the language the person chose and sets it.
import type { EngineInterface } from 'claude-code'
import { huisVan, map } from './map'
import { TAAL_BESTAND, kiesTaal, leesKeuze, zetTaal } from './taal'
import type { Taal } from './taal'

// The language the person sees (taal.ts): the choice in LeanMap/taal, else Claude Code's own `language` setting, else English.
export async function taalPad($: EngineInterface) {
  return `${await map($)}/LeanMap/${TAAL_BESTAND}`
}
export async function leesTaal($: EngineInterface): Promise<Taal> {
  const k = leesKeuze(await $.fs.read(await taalPad($)).catch(() => ''))
  const x = k ?? kiesTaal(null, await $.fs.read(`${await huisVan($)}/.claude/settings.json`).catch(() => ''))
  zetTaal(x)

  return x
}
