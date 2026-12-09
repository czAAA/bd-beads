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
import { useDialogs, type Dialogs } from '../shell/useDialogs'

/** What the reference image needs from the app shell: the open Project and its write path, the library's ids, where
 * pictures are kept and how they are made and read, and the panels it puts away or opens. */
export interface ReferenceImageFlowDeps {
  currentProject: () => Project | undefined
  replaceProject: (project: Project) => void
  /** Every Project id the library holds, sealed ones too: a picture of none of them is dropped. */
  libraryIds: () => readonly string[]
  /** Resolves once `libraryIds` is complete (Recently deleted is read late, ticket 1318): the start-up drop waits for it. */
  libraryIdsReady?: Promise<unknown>
  store: PictureStore
  /** A picked file made ready to keep; throws an ImageConversionError for one Convert image would refuse. */
  prepare: (file: File) => Promise<PreparedPicture>
  decode: (blob: Blob) => Promise<DrawablePicture>
  /** The Canvas positions in view: what a picture is fitted inside on an empty Canvas without a Frame. */
  inView: () => Rect | undefined
  /** Pans the shortest way that brings a part of the drawing into view, zoom kept (ticket 0934): a picture shown out of
   * view (ticket 1011). */
  bringIntoView: (locate: (surface: SurfaceView) => Region | undefined) => void
  announce: (text: string) => void
  /** Opens the Project panel, where a refusal of a file picked from the strip button is told. */
  openProjectPanel: () => void
  /** Puts the open panel away, as a new picture lands, so it shows (ticket 1118). */
  closePanel: () => void
  /** The dialog registry Remove image asks through (ticket 0618); its own when none is given. */
  dialogs?: Dialogs
}

/** The Project panel's reference image section, by its fold id (usePanelSection). */
export const REFERENCE_SECTION_ID = 'project:reference'

/** Where a file was picked: the strip button, the Project panel's section, or the picture bar's Replace (ticket 0883). */
export type PickedFrom = 'strip' | 'panel' | 'bar'

/** The open Project's picture as the flow holds it: its bytes, and once decoded, what draws it. */
interface LoadedPicture {
  projectId: string
  blob: Blob
  drawable?: DrawablePicture
}

/** The reference image (ReferenceImage card, ticket 0790, ADR 0089): its picture, kept on the device by Project id, shown,
 * hidden, its opacity and place. A view like Background: saved through `replaceProject`, never an Undo step nor held by
 * Row progress; a device that won't keep the picture shows it for the session. */
export function useReferenceImageFlow(deps: ReferenceImageFlowDeps) {
  const dialogs = deps.dialogs ?? useDialogs()
  const removing = dialogs.flag('remove-reference-image')
  const image = computed(() => deps.currentProject()?.referenceImage)
  /** A picked file is being read and made smaller. */
  const preparing = ref(false)
  /** Why the last picked file was refused, told in the Project panel's section. */
  const refusal = ref<ImageRejection>()
  /** The place a drag shows before it is let go and saved. */
  const draft = ref<ReferencePlace>()
  /** The crop a drag shows before it is let go and saved (ticket 1340); `none` is the whole picture. */
  const draftCrop = ref<{ crop: ReferenceCrop | undefined }>()
  /** Crop mode is on (ticket 1340): the handles pull the crop, not the size. A view for the session. */
  const cropping = ref(false)
  const loaded = shallowRef<LoadedPicture>()
  /** Pictures the device refused to keep (ticket 1083), by Project id: shown for the
   * session from here. */
  const session = new Map<string, Blob>()
  const unsaved = ref(new Set<string>())
  /** The picture lies over the beads, to compare them against it (ticket 1009): a view for the session, not saved, put
   * back under as another Project opens. */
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

  /** The kept part of the picture now: a drag's as it goes, else the saved one (ticket 1340). */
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

  /** Where the picture lies now: a drag's place as it goes, else the saved one (the picture bar's size, ticket 0883). */
  const place = computed(() => draft.value ?? image.value?.place)
  /** The open Project's picture, its stored bytes, once held: what Convert to beads reads. */
  const blob = computed(() => (loaded.value?.projectId === deps.currentProject()?.id ? loaded.value?.blob : undefined))

  /** The Project panel's thumbnail: the kept picture's address. */
  const thumbnail = computed(() => (loaded.value?.projectId === deps.currentProject()?.id ? loaded.value?.drawable?.url : undefined))
  /** The open Project's picture is shown but not kept on the device. */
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

  /** Holds a Project's picture and decodes it to be drawn. */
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

  /** The Project's picture where this session already holds it, without asking the device. */
  function heldPicture(projectId: string): Blob | undefined {
    return session.get(projectId) ?? (loaded.value?.projectId === projectId ? loaded.value.blob : undefined)
  }

  async function pictureOf(projectId: string): Promise<Blob | undefined> {
    return heldPicture(projectId) ?? (await deps.store.get(projectId))
  }

  /** A picked file (the strip button, Add reference image, Replace image in the panel or on the picture bar): made ready
   * and kept; a new picture is fitted and shown, the panel put away (ticket 1118), a replacement keeps the place. A refused
   * file changes nothing and says why in the Project panel's section, which opens for it when picked outside the panel. */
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

  /** The strip button and `I`: shows or hides the picture; one shown out of view is brought into it (ticket 1011). */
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

  /** Shows or hides the picture: Convert to beads hides it after, and its toast's Undo shows it again (ticket 0883). */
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

  /** Remove image asks first (ConfirmDialogs card). */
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

  /** A handle's or the Move grip's drag, drawn as it goes and saved once it is let go. */
  function preview(place: ReferencePlace): void {
    draft.value = place
  }

  /** A change to the picture's place, saved: a drag let go or a key; announced where it says so. */
  function commit(place: ReferencePlace, announcement?: string): void {
    draft.value = undefined
    const project = deps.currentProject()
    if (!project?.referenceImage) return
    save(project, { ...project.referenceImage, place })
    if (announcement) deps.announce(announcement)
  }

  /** Crop mode on or off, from the picture bar's Crop (ticket 1340). */
  function toggleCrop(): void {
    if (image.value?.shown) cropping.value = !cropping.value
  }

  function endCrop(): void {
    cropping.value = false
  }

  /** A crop handle's drag, drawn as it goes and saved once it is let go. */
  function previewCrop(next: ReferenceCrop | undefined): void {
    draftCrop.value = { crop: next }
  }

  /** A change to the crop, saved: a drag let go or a key. It is a view like the place, not an Undo step. */
  function commitCrop(next: ReferenceCrop | undefined, announcement?: string): void {
    draftCrop.value = undefined
    const project = deps.currentProject()
    if (!project?.referenceImage || sameCrop(project.referenceImage.crop, next)) return
    const { crop: _before, ...rest } = project.referenceImage
    save(project, next ? { ...rest, crop: next } : rest)
    if (announcement) deps.announce(announcement)
  }

  /** The pictures an export carries, of those Projects that have one. */
  async function picturesOf(projectIds: readonly string[]): Promise<Map<string, Blob>> {
    const found = await Promise.all(projectIds.map(async (id) => [id, await pictureOf(id)] as const))
    return new Map(found.filter((entry): entry is readonly [string, Blob] => entry[1] !== undefined))
  }

  /** Import a project: each Project's picture kept under the id it came in under. */
  async function keepImported(pictures: ReadonlyMap<string, Blob>): Promise<void> {
    await Promise.all([...pictures].map(([id, blob]) => keep(id, blob)))
  }

  // The open Project's picture is read from the device when it opens, or when its settings arrive with no picture held.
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

  // A Project gone from the library (Delete, Delete all, removed from Saved Projects) takes its picture with it; at
  // start, every picture of no Project is dropped.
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
