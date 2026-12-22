import type { Locale } from '../domain/locale'
import type { ShellTranslations } from './en/shell'
import type { HomepageTranslations } from './en/homepage'
import type { AccountTranslations } from './en/account'
import type { ToolsTranslations } from './en/tools'
import type { ColorsTranslations } from './en/colors'
import type { PanelsTranslations } from './en/panels'
import type { ProjectsTranslations } from './en/projects'
import type { CanvasTranslations } from './en/canvas'
import type { PrintTranslations } from './en/print'
import type { FrameTranslations } from './en/frame'
import type { ConvertTranslations } from './en/convert'
import type { ReferenceTranslations } from './en/reference'
import type { AcademyTranslations } from './en/academy'

export type { Locale }
export type { InsideChapterId, InsideRowId } from './en/homepage'
export type { SettingWords } from './en/panels'

/** Every string the app shows, in one language: each area's strings put together, one file per area (ticket 1135). */
export interface Translations
  extends
    ShellTranslations,
    HomepageTranslations,
    AccountTranslations,
    ToolsTranslations,
    ColorsTranslations,
    PanelsTranslations,
    ProjectsTranslations,
    CanvasTranslations,
    PrintTranslations,
    FrameTranslations,
    ConvertTranslations,
    ReferenceTranslations,
    AcademyTranslations {}
