import { effectScope, shallowRef, watch, type EffectScope, type Ref } from 'vue'
import { DEFAULT_BEAD } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { converterStart, type ConvertChoices } from '../../domain/convertChoices'
import type { CreateProjectInput } from '../../domain/createProject'
import { fillBlanks } from '../../domain/fillBlanks'
import type { DecodeImage } from '../../domain/imageConversion'
import type { PaletteCodes } from '../../domain/palette'
import type { GridPosition } from '../../domain/grid'
import type { Grid, Project } from '../../domain/project'
import type { AllSettingsRequest } from '../project/usePictureBarFlow'
import { DEFAULT_TECHNIQUE } from '../../domain/weave'
import { projectNameOf } from '../../domain/layerRecord'
import type { AppPage } from '../shell/useAppPage'
import { useConvertImageWizard, type ConvertImageWizard } from './useConvertImageWizard'
import { useConvertStepInfo } from './useConvertStepInfo'
import type { FlowDeps } from '../shell/flowDeps'

export interface ConvertImageFlowDeps extends Pick<FlowDeps, 'messages' | 'showToast' | 'dialogs'> {
  /** For a Project made without the form; empty when none is set. */
  makerName?: () => string
  appPage: AppPage
  addProject: (project: Project) => void
  decodeImage: DecodeImage
  loadCatalog: (id: string) => Promise<ColorCatalog>
  /** What Close goes on to once the page has gone: the New Project form while no Project is open. */
  onClosed?: () => void
  /** Puts the converted beads on the open Project where the reference image lies. */
  addToCanvas?: (grid: Grid, laid: { corner: GridPosition; scale: number }, codes: PaletteCodes) => void
  convertChoices: Ref<ConvertChoices>
  /** "Don't show again" ticked on Grid's Step info: it no longer opens by itself. */
  gridStepInfoOff: Ref<boolean>
}

/** An App page that makes a new Project; leaving adds nothing and touches the open Project not at all. Once a
 * picture is set it guards leaving: the person is asked first. */
export function useConvertImageFlow(deps: ConvertImageFlowDeps) {
  const dialogs = deps.dialogs
  const { appPage } = deps
  /** Its effects live in a scope of their own, stopped when the page goes. */
  const session = shallowRef<ConvertImageWizard>()
  let scope: EffectScope | undefined
  /** The form's last values, for a picture dropped while the form is not shown. */
  const lastDraft = shallowRef<CreateProjectInput>({ name: '', technique: DEFAULT_TECHNIQUE, beadId: DEFAULT_BEAD.id, makerName: '' })
  /** The names are asked only on the form, so without it the Project is named after the file, with this device's
   * maker's name. */
  const withoutForm = (): CreateProjectInput => ({ ...lastDraft.value, name: '', makerName: deps.makerName?.() ?? '' })

  /** The reference image's All settings that opened the page, whose beads Add to Canvas puts on the open Project. */
  let fromReference: AllSettingsRequest | undefined

  function open(draft: CreateProjectInput = withoutForm(), file?: File, request?: AllSettingsRequest): ConvertImageWizard {
    scope?.stop()
    scope = effectScope()
    fromReference = request
    // From the reference image the page keeps what it was opened with; else what this device used last (ticket 0893).
    const { start, source, finishes } = request ? { start: draft, source: undefined, finishes: request.finishes } : converterStart(draft, deps.convertChoices.value)
    const wizard = scope.run(() =>
      useConvertImageWizard({ start, startSource: source, startFinishes: finishes, decodeImage: deps.decodeImage, loadCatalog: deps.loadCatalog, addsToCanvas: !!request }),
    )!
    session.value = wizard
    if (file) void wizard.setFile(file)
    appPage.open('convert-image')
    return wizard
  }

  async function openFromReference(request: AllSettingsRequest, draft: CreateProjectInput): Promise<void> {
    const wizard = open(draft, undefined, request)
    await wizard.setFile(new File([request.picture], request.name, { type: request.picture.type }))
    if (session.value !== wizard || !wizard.hasPicture.value) return
    wizard.setLie(request.lie, request.crop)
    wizard.setSource(request.source)
    wizard.setMaxColors(request.colors)
  }

  // However the page goes (Create, or a leave the guard allowed), what was set up on it goes with it.
  watch(
    appPage.page,
    (page) => {
      if (page === 'convert-image') return
      scope?.stop()
      scope = undefined
      session.value = undefined
      fromReference = undefined
    },
    { flush: 'sync' },
  )

  /** Only with no dialog and no other page showing. */
  function onPicture(file: File): boolean {
    if (dialogs.open.value || appPage.page.value !== 'editor') return false
    open(withoutForm(), file)
    return true
  }

  const leaving = dialogs.flag('leave-converter')
  let answer: ((leave: boolean) => void) | undefined

  /** True on Leave, false on Back to converter (and on Escape). */
  function askToLeave(): Promise<boolean> {
    answer?.(false)
    return new Promise((resolve) => {
      answer = resolve
      leaving.value = true
    })
  }

  function settleLeave(leave: boolean) {
    leaving.value = false
    const resolve = answer
    answer = undefined
    resolve?.(leave)
  }

  // The guard is registered while a picture is set: with none there is nothing to lose, and leaving is at once.
  let unregister: (() => void) | undefined
  watch(
    () => session.value?.hasPicture.value ?? false,
    (hasPicture) => {
      unregister?.()
      unregister = hasPicture ? appPage.registerLeaveGuard(askToLeave) : undefined
    },
    { flush: 'sync' },
  )

  /** Close (×), Escape and the browser's Back: the same way out as a Menu action that leaves. True once the page has
   * gone, false when the person stayed. */
  async function close(): Promise<boolean> {
    if (!(await appPage.leave())) return false
    deps.onClosed?.()
    return true
  }

  function onCreate() {
    const request = fromReference
    if (request && session.value) {
      const grid = session.value.canvasGrid()
      const { codes } = session.value.palette.value
      const laid = { corner: session.value.canvasCorner()!, scale: session.value.canvasScale() }
      appPage.open('editor')
      deps.addToCanvas?.(grid, laid, codes)
      return
    }
    const wizard = session.value
    const project = wizard?.createProject()
    if (!wizard || !project) return
    deps.convertChoices.value = {
      beadId: wizard.bead.value.id,
      technique: wizard.technique.value,
      techniqueSettings: wizard.techniqueSettings.value,
      ...(wizard.chosenSource.value ? { source: wizard.chosenSource.value } : {}),
      ...(wizard.finishes.value.length > 0 ? { finishes: [...wizard.finishes.value] } : {}),
    }
    appPage.open('editor')
    deps.addProject(project)
    const made = fillBlanks(deps.messages().convertImage.createdToast, { name: projectNameOf(project) })
    deps.showToast('project-created', made, 'success')
  }

  return {
    session,
    stepInfo: useConvertStepInfo({ dialogs, session, gridStepInfoOff: deps.gridStepInfoOff }),
    leaving,
    open,
    openFromReference,
    onPicture,
    onCreate,
    onClose: close,
    onConfirmLeave: () => settleLeave(true),
    onCancelLeave: () => settleLeave(false),
    onNewProjectDraft: (draft: CreateProjectInput) => (lastDraft.value = draft),
  }
}
