import type { Ref } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import type { PillTile } from '../../domain/toolPill'
import type { DevicePreferences } from '../../services/devicePreferences'
import { pillTileAction } from '../shell/controlRegistry'
import type { FlowDeps } from '../shell/flowDeps'

export interface PillTileNamesDeps extends Pick<FlowDeps, 'messages' | 'showToast'> {
  /** A finger has no hover to show a Tooltip. */
  touch: Readonly<Ref<boolean>>
  preferences: DevicePreferences
}

/** Once per tile on this device, and never with a mouse. The tap still does its job. */
export function usePillTileNames(deps: PillTileNamesDeps) {
  const named = deps.preferences.get('pillTilesNamed')

  function onPillTileTap(tile: PillTile) {
    if (!deps.touch.value || named.value.includes(tile)) return
    named.value = [...named.value, tile]
    const t = deps.messages()
    const action = pillTileAction(tile)
    const line = (action.touchBody ?? action.body)?.(t) ?? ''
    deps.showToast('pill-tile-name', fillBlanks(t.toolPill.tileNamed, { name: action.name(t), line }), 'info')
  }

  return { onPillTileTap }
}
