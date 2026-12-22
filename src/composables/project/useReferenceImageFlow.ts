import { firstFrameId } from '../../domain/layerRecord'
import { computed, readonly, ref, shallowRef, watch } from 'vue'
import type { Rect } from '../../domain/canvas'
import { ImageConversionError, type ImageRejection } from '../../domain/imageConversion'
import { touch, type Project } from '../../domain/project'
import {
  newReferenceImage,
  referenceHeight,
  replacedPicture,
  sameCrop,
  visibleOf,
  withReferenceImage,
  type OpacityStep,
  type ReferenceBox,
  type ReferenceCrop,
  type ReferenceImage,
  type ReferencePlace,
  type WidthLimits,
} from '../../domain/referenceImage'
import { placeOnScreen, referenceBoxPx, referenceWidthLimits, type DrawnReference } from '../../rendering/referenceImage'
import type { Region, SurfaceView } from '../../rendering/surfaceView'
import type { PictureStore } from '../../services/pictureStore'
import type { DrawablePicture, PreparedPicture } from '../../services/referencePicture'
import { pictureBounds } from '../canvas/pictureBarPlacement'
import type { FlowDeps } from '../shell/flowDeps'

export interface ReferenceImageFlowDeps extends Pick<FlowDeps, 'currentProject' | 'dialogs'> {
  replaceProject: (project: Project) => void
  /** Sealed ones too: a picture whose Project is not among them is dropped. */
  libraryIds: () => readonly string[]
  /** Resolves once `libraryIds` is complete (Recently deleted is read late): the start-up drop waits for it. */
  libraryIdsReady?: Promise<unknown>
  store: PictureStore
  /** Throws an ImageConversionError for a file Convert image would refuse. */
  prepare: (file: File) => Promise<PreparedPicture>
  decode: (blob: Blob) => Promise<DrawablePicture>
  /** What a picture is fitted inside on an empty Canvas without a Frame. */
  inView: () => Rect | undefined
  bringIntoView: (locate: (surface: SurfaceView) => Region | undefined) => void
  announce: (text: string) => void
  /** Where a refusal of a file picked from the strip button is told. */
  openProjectPanel: () => void
  /** As a new picture lands, so it shows. */
  closePanel: () => void
}

/** The fold id usePanelSection keeps. */
export const REFERENCE_SECTION_ID = 'project:reference'

export type PickedFrom = 'strip' | 'panel' | 'bar'

/** `drawable` is there once the bytes are decoded. */
interface LoadedPicture {
  projectId: string
  blob: Blob
  drawable?: DrawablePicture
}

/** A view like Background (ADR 0089): saved through `replaceProject`, never an Undo step nor held by Row progress; a
 * device that won't keep the picture shows it for the session. */
export function useReferenceImageFlow(deps: ReferenceImageFlowDeps) {
  const dialogs = deps.dialogs
  const removing = dialogs.flag('remove-reference-image')
  const image = computed(() => deps.currentProject()?.referenceImage)
  const preparing = ref(false)
  const refusal = ref<ImageRejection>()
  /** Shown by a drag before it is let go and saved. */
  const draft = ref<ReferencePlace>()
  /** Shown by a drag before it is let go and saved; no `crop` is the whole picture. */
  const draftCrop = ref<{ crop: ReferenceCrop | undefined }>()
  /** The handles pull the crop, not the size. A view for the session. */
  const cropping = ref(false)
  const loaded = shallowRef<LoadedPicture>()
  /** Pictures the device refused to keep, by Project id: shown for the session from here. */
  const session = new Map<string, Blob>()
  const unsaved = ref(new Set<string>())
  /** The picture lies over the beads, to compare them against it: not saved, put back under as another Project
   * opens. */
  const over = ref(false)
  watch(
    () => deps.currentProject()?.id,
    () => (over.value = false),
  )
  // Crop mode ends with the picture: another Project, or the picture hidden, replaced or removed.
  watch(
    () => [deps.currentProject()?.id, image.value?.shown, image.value?.picture.name, image.value?.picture.bytes] as const,
    () => {
      cropping.value = false
      draftCrop.value = undefined
    },
  )

  /** The Canvas's box, or the part in view on an empty Canvas without a Frame. */
  function box(project: Project): ReferenceBox {
    return referenceBoxPx(project, deps.inView(), firstFrameId(project))
  }

  const limits = computed<WidthLimits | undefined>(() => {
    const project = deps.currentProject()
    return project && referenceWidthLimits(project, box(project))
  })

  /** A drag's as it goes, else the saved one. */
  const cropNow = computed(() => (draftCrop.value ? draftCrop.value.crop : image.value?.crop))

  const drawn = computed<DrawnReference | undefined>(() => {
    const project = deps.currentProject()
    const shown = image.value
    const picture = loaded.value
    if (!project || !shown?.shown || picture?.projectId !== project.id || !picture.drawable) return undefined
    const place = draft.value ?? shown.place
    const crop = cropNow.value
    return { image: picture.drawable.image, place, height: referenceHeight({ picture: shown.picture, place }), ...(crop ? { crop } : {}), opacity: shown.opacity, over: over.value }
  })

  /** A drag's place as it goes, else the saved one. */
  const place = computed(() => draft.value ?? image.value?.place)
  const blob = computed(() => (loaded.value?.projectId === deps.currentProject()?.id ? loaded.value?.blob : undefined))

  const thumbnail = computed(() => (loaded.value?.projectId === deps.currentProject()?.id ? loaded.value?.drawable?.url : undefined))
  const notSaved = computed(() => {
    const project = deps.currentProject()
    return !!project?.referenceImage && unsaved.value.has(project.id)
  })

  function save(project: Project, next: ReferenceImage | undefined): void {
    deps.replaceProject(touch(withReferenceImage(project, next), {}))
  }

  function release(): void {
    loaded.value?.drawable?.release()
    loaded.value = undefined
  }

  async function hold(projectId: string, blob: Blob): Promise<void> {
    release()
    const holding: LoadedPicture = { projectId, blob }
    loaded.value = holding
    try {
      const drawable = await deps.decode(blob)
      if (loaded.value === holding) loaded.value = { ...holding, drawable }
      else drawable.release()
    } catch {
      // A kept picture that no longer decodes: the Project keeps its settings and draws none.
    }
  }

  async function keep(projectId: string, blob: Blob): Promise<void> {
    const kept = await deps.store.put(projectId, blob)
    const refused = new Set(unsaved.value)
    if (kept) {
      session.delete(projectId)
      refused.delete(projectId)
    } else {
      session.set(projectId, blob)
      refused.add(projectId)
    }
    unsaved.value = refused
  }

  /** Without asking the device. */
  function heldPicture(projectId: string): Blob | undefined {
    return session.get(projectId) ?? (loaded.value?.projectId === projectId ? loaded.value.blob : undefined)
  }

  async function pictureOf(projectId: string): Promise<Blob | undefined> {
    return heldPicture(projectId) ?? (await deps.store.get(projectId))
  }

  /** A new picture is fitted and shown, the panel put away; a replacement keeps the place. A refused file changes
   * nothing and says why in the Project panel's section, which opens for it when picked outside the panel. */
  async function pick(file: File, from: PickedFrom): Promise<void> {
    const started = deps.currentProject()
    if (!started) return
    refusal.value = undefined
    preparing.value = true
    let prepared: PreparedPicture
    try {
      prepared = await deps.prepare(file)
    } catch (error) {
      refusal.value = error instanceof ImageConversionError ? error.reason : 'decodeFailed'
      if (from !== 'panel') deps.openProjectPanel()
      return
    } finally {
      preparing.value = false
    }
    const project = deps.currentProject()
    // The person moved to another Project while the picture was being made ready: it is not this one's.
    if (!project || project.id !== started.id) return
    const existing = project.referenceImage
    const next = existing ? replacedPicture(existing, prepared.picture) : newReferenceImage(prepared.picture, box(project))
    await keep(project.id, prepared.blob)
    const opened = hold(project.id, prepared.blob)
    save(deps.currentProject() ?? project, next)
    if (!existing) deps.closePanel()
    await opened
  }

  /** A picture shown out of view is brought into it. */
  function toggleShown(): void {
    const project = deps.currentProject()
    if (!project?.referenceImage) return
    save(project, { ...project.referenceImage, shown: !project.referenceImage.shown })
    const { picture, place, shown, crop } = project.referenceImage
    if (!shown) deps.bringIntoView((surface) => {
      const kept = visibleOf(place, referenceHeight({ picture, place }), crop)
      const { left, top, width, height } = pictureBounds(placeOnScreen(surface, kept.place, kept.height))
      return { x: left, y: top, width, height }
    })
  }

  function setShown(shown: boolean): void {
    const project = deps.currentProject()
    if (!project?.referenceImage || project.referenceImage.shown === shown) return
    save(project, { ...project.referenceImage, shown })
  }

  function setOver(on: boolean): void {
    over.value = on
  }

  function setOpacity(opacity: OpacityStep): void {
    const project = deps.currentProject()
    if (!project?.referenceImage || project.referenceImage.opacity === opacity) return
    save(project, { ...project.referenceImage, opacity })
  }

  function requestRemove(): void {
    if (image.value) removing.value = true
  }

  function cancelRemove(): void {
    removing.value = false
  }

  async function confirmRemove(): Promise<void> {
    removing.value = false
    const project = deps.currentProject()
    if (!project?.referenceImage) return
    draft.value = undefined
    release()
    session.delete(project.id)
    save(project, undefined)
    await deps.store.remove(project.id)
  }

  /** Drawn as it goes and saved once it is let go. */
  function preview(place: ReferencePlace): void {
    draft.value = place
  }

  function commit(place: ReferencePlace, announcement?: string): void {
    draft.value = undefined
    const project = deps.currentProject()
    if (!project?.referenceImage) return
    save(project, { ...project.referenceImage, place })
    if (announcement) deps.announce(announcement)
  }

  function toggleCrop(): void {
    if (image.value?.shown) cropping.value = !cropping.value
  }

  function endCrop(): void {
    cropping.value = false
  }

  /** Drawn as it goes and saved once it is let go. */
  function previewCrop(next: ReferenceCrop | undefined): void {
    draftCrop.value = { crop: next }
  }

  /** A view like the place, not an Undo step. */
  function commitCrop(next: ReferenceCrop | undefined, announcement?: string): void {
    draftCrop.value = undefined
    const project = deps.currentProject()
    if (!project?.referenceImage || sameCrop(project.referenceImage.crop, next)) return
    const { crop: _before, ...rest } = project.referenceImage
    save(project, next ? { ...rest, crop: next } : rest)
    if (announcement) deps.announce(announcement)
  }

  async function picturesOf(projectIds: readonly string[]): Promise<Map<string, Blob>> {
    const found = await Promise.all(projectIds.map(async (id) => [id, await pictureOf(id)] as const))
    return new Map(found.filter((entry): entry is readonly [string, Blob] => entry[1] !== undefined))
  }

  /** Each under the id its Project came in under. */
  async function keepImported(pictures: ReadonlyMap<string, Blob>): Promise<void> {
    await Promise.all([...pictures].map(([id, blob]) => keep(id, blob)))
  }

  // When a Project opens, or when its settings arrive with no picture held.
  watch(
    () => {
      const project = deps.currentProject()
      return project?.referenceImage ? project.id : undefined
    },
    async (projectId) => {
      draft.value = undefined
      if (projectId === undefined) return release()
      if (loaded.value?.projectId === projectId) return
      const blob = await pictureOf(projectId)
      if (blob && deps.currentProject()?.id === projectId) await hold(projectId, blob)
    },
    { immediate: true },
  )

  // At start, every picture of no Project is dropped.
  const dropStrays = () => void deps.store.keepOnly(new Set(deps.libraryIds()))
  if (deps.libraryIdsReady) void deps.libraryIdsReady.then(dropStrays)
  else dropStrays()
  watch(
    () => deps.libraryIds(),
    (now, before) => {
      const kept = new Set(now)
      for (const id of before ?? []) {
        if (kept.has(id)) continue
        session.delete(id)
        void deps.store.remove(id)
      }
    },
  )

  return {
    image,
    drawn,
    thumbnail,
    notSaved,
    preparing,
    refusal,
    limits,
    removing,
    pick,
    toggleShown,
    setShown,
    setOpacity,
    over: readonly(over),
    setOver,
    place,
    crop: cropNow,
    cropping: readonly(cropping),
    toggleCrop,
    endCrop,
    previewCrop,
    commitCrop,
    blob,
    requestRemove,
    cancelRemove,
    confirmRemove,
    preview,
    commit,
    picturesOf,
    keepImported,
  }
}
