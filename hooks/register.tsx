// Joins the parts of the plugin: starts over and adds the hooks. INDELING.md says which file does what.
// The order counts: of two hooks on the same event the first added is the outermost.
import type { Register } from 'claude-code'
import { haakBalk } from './haak-balk'
import { haakBeeldTool, haakKoppelingBeeld, haakLeesBeeld } from './haak-beeld'
import { haakBeurtBegin, haakBeurtKlaar, haakBeurtStap } from './haak-beurt'
import { haakHulpagent } from './haak-hulpagent'
import { haakKeten } from './haak-keten'
import { haakKlassiek } from './haak-klassiek'
import { haakOpdracht } from './haak-opdracht'
import { haakPaneel } from './haak-paneel'
import { haakBericht, haakBijlage, haakContext, haakSkill, haakSysteemprompt } from './haak-prompt'
import { haakSamenvat } from './haak-samenvat'
import { haakSessie } from './haak-sessie'
import { haakChatTip, haakMeerPerVerzoek, haakToolLogboek, haakToolToestemming } from './haak-tool'
import { haakToolAanbod, haakToolBeschrijving, haakToolSearch } from './haak-toollijst'
import { haakUitvoer } from './haak-uitvoer'
import { haakLessenBijFout, haakZoek, haakZoekMag } from './haak-zoek'
import { beginOpnieuw } from './herstart'

export const register: Register = on => {
  beginOpnieuw()
  haakToolBeschrijving(on)
  haakToolToestemming(on)
  haakSamenvat(on)
  haakBeurtStap(on)
  haakBeurtBegin(on)
  haakToolAanbod(on)
  haakSysteemprompt(on)
  haakContext(on)
  haakBijlage(on)
  haakToolLogboek(on)
  haakToolSearch(on)
  haakHulpagent(on)
  haakMeerPerVerzoek(on)
  haakChatTip(on)
  haakSkill(on)
  haakUitvoer(on)
  haakKoppelingBeeld(on)
  haakLeesBeeld(on)
  haakZoekMag(on)
  haakLessenBijFout(on)
  haakZoek(on)
  haakBeeldTool(on)
  haakKeten(on)
  haakKlassiek(on)
  haakSessie(on)
  haakOpdracht(on)
  haakBericht(on)
  haakBeurtKlaar(on)
  haakBalk(on)
  haakPaneel(on)
}
