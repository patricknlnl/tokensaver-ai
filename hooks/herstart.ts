// What starts over each time the plugin is loaded: register calls it first.
import { aanuitStaat } from './aanuit'
import { alleenBeeld, beeldwerkStaat, tekstGelezen } from './beeldwerk'
import { gemeten } from './beginkort'
import { mapStaat } from './map'
import { hulpModel, modelStaat } from './model'
import { openStaat } from './open'
import { toernooizinStaat } from './toernooizin'
import { korter, lijstGelogd, lijsten, maat, motorLui, onsLui } from './toollijst'
import { ctxNu, vensterkeusStaat, wachtKost } from './vensterkeus'
import { verderkortStaat } from './verderkort'

export const beginOpnieuw = (): void => {
  mapStaat.mapNu = undefined
  vensterkeusStaat.standaard = null
  ctxNu.clear()
  wachtKost.clear()
  alleenBeeld.clear()
  tekstGelezen.clear()
  beeldwerkStaat.beeldAanNu = false
  beeldwerkStaat.tekenend = 0
  hulpModel.clear()
  aanuitStaat.uitNu = undefined
  modelStaat.hoofdDenk = null
  toernooizinStaat.zinGelogd = ''
  openStaat.openCache = null
  openStaat.openGeschreven = ''
  gemeten.clear()
  maat.clear()
  motorLui.clear()
  verderkortStaat.naSamenNu = 0
  onsLui.clear()
  korter.clear()
  lijsten.clear()
  lijstGelogd.clear()
}
