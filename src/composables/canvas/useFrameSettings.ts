import { computed } from 'vue'
import { techniqueChoicesOf } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import { frameById } from '../../domain/layerRecord'
import { frameWeave } from '../../domain/layerWeave'
import type { Project } from '../../domain/project'
import { rowProgressStarted } from '../../domain/rowProgress'
import { describeWeave, weaveSettings } from '../../domain/weave'
import { weaveSettingWords } from '../../i18n/settingWords'
import { useI18n } from '../../i18n/useI18n'

/** The Frame's Weave, its Technique choice and the settings its Technique describes, never named per Technique. All are locked once a pass is done, as a
 * Drop moves the passes. */
export function useFrameSettings(project: () => Project, frame: () => FrameId) {
  const { t } = useI18n()
  const weave = computed(() => frameWeave(project(), frame()))
  const locked = computed(() => rowProgressStarted(project(), frame()))
  const settings = computed(() => {
    const values = weaveSettings(weave.value)
    return describeWeave(weave.value).settings.map((setting) => ({
      setting,
      value: values[setting.id]!,
      disabledBody: locked.value ? weaveSettingWords(t.value, setting).locked : undefined,
    }))
  })
  const techniques = computed(() => techniqueChoicesOf({ shape: frameById(project(), frame())?.shape, technique: weave.value.technique }))
  return { weave, locked, settings, techniques }
}
