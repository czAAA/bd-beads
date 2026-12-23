import { MAX_FRAME_NAME } from '../../domain/frameName'
import type { Translations } from '../../i18n/translations'

export function frameNameLine(t: Translations, name: string | undefined) {
  return {
    bare: true,
    label: t.panels.project.nameLabel,
    value: name ?? '',
    editLabel: t.frame.nameEdit,
    editTooltip: t.frame.nameTooltip,
    emptyText: t.frame.nameEmpty,
    placeholder: t.fields.frameName,
    maxlength: MAX_FRAME_NAME,
    normalize: (raw: string) => raw.trim(),
    testid: 'margin-frame-name',
  }
}
