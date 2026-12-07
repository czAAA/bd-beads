import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { en } from '../../i18n/en'
import type { SealedProject } from '../../domain/sealedProject'
import { useDeleteProjectFlow } from './useDeleteProjectFlow'
import { useToasts } from '../ui/useToasts'

const DELETED_TOAST = 'project-deleted'
const NAMES: Record<string, string> = { moth: 'Moth', owl: 'Owl' }
const held = (id: string) => ({ id, name: NAMES[id] }) as unknown as SealedProject

function setup(open?: string) {
  const openId = ref(open)
  const { toasts, show, dismiss } = useToasts()
  let removed: SealedProject[] = []
  const deps = {
    findProject: (id: string) => (NAMES[id] ? { id, name: NAMES[id]! } : undefined),
    removeProject: vi.fn((id: string) => {
      removed = [held(id)]
      if (openId.value === id) openId.value = id === 'owl' ? 'moth' : undefined
    }),
    removeProjects: vi.fn((ids: readonly string[]) => void (removed = ids.map(held))),
    restoreRemoved: vi.fn(),
    forgetRemoved: vi.fn(),
    removedProjects: () => removed,
    keepDeleted: vi.fn(),
    undoDeleted: vi.fn(),
    openProjectId: () => openId.value,
    showToast: show,
    toastShowing: (id: string) => toasts.value.some((toast) => toast.id === id),
    messages: () => en,
    locale: () => 'en' as const,
  }
  const toast = () => toasts.value.find((each) => each.id === DELETED_TOAST)
  return { deps, openId, toast, dismiss, ...useDeleteProjectFlow(deps) }
}

describe('useDeleteProjectFlow', () => {
  it('moves the named Project to Recently deleted at once, asking nothing (ticket 1318)', () => {
    const { deps, onDelete } = setup()
    onDelete('owl')
    expect(deps.removeProject).toHaveBeenCalledExactlyOnceWith('owl')
    expect(deps.keepDeleted).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: 'owl' })])
  })

  it('does nothing for a Project the library does not hold', () => {
    const { deps, onDelete } = setup()
    onDelete('gone')
    expect(deps.removeProject).not.toHaveBeenCalled()
    expect(deps.keepDeleted).not.toHaveBeenCalled()
  })

  it('names the deleted Project once its delete leaves no Project open, until one opens', async () => {
    const { openId, deletedName, onDelete } = setup('moth')
    expect(deletedName.value).toBeUndefined()
    onDelete('moth')
    expect(deletedName.value).toBe('Moth')

    openId.value = 'owl'
    await nextTick()
    expect(deletedName.value).toBeUndefined()
  })

  it('names no Project when another one stays open after the delete', () => {
    const { deletedName, onDelete } = setup('moth')
    onDelete('owl')
    expect(deletedName.value).toBeUndefined()
  })

  it('says it moved to Recently deleted, with Undo that brings it back and lets Recently deleted go of it', () => {
    const { deps, toast, onDelete } = setup('owl')
    onDelete('owl')
    expect(toast()).toMatchObject({ text: '“Owl” moved to Recently deleted.', tone: 'success', action: { label: 'Undo' } })

    toast()!.action!.run()
    expect(deps.restoreRemoved).toHaveBeenCalledOnce()
    expect(deps.undoDeleted).toHaveBeenCalledExactlyOnceWith(['owl'])
  })

  it('holds the deleted Project for Undo while its toast shows, and lets it go once the toast goes', async () => {
    const { deps, dismiss, onDelete } = setup('moth')
    onDelete('owl')
    await nextTick()
    expect(deps.forgetRemoved).not.toHaveBeenCalled()

    dismiss(DELETED_TOAST)
    await nextTick()
    expect(deps.forgetRemoved).toHaveBeenCalledOnce()
  })

  it('moves several Projects at once with one toast and one Undo (ticket 1320)', () => {
    const { deps, toast, onDeleteMany } = setup('moth')
    onDeleteMany(['moth', 'owl', 'gone'])
    expect(deps.removeProjects).toHaveBeenCalledExactlyOnceWith(['moth', 'owl'])
    expect(deps.keepDeleted).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: 'moth' }), expect.objectContaining({ id: 'owl' })])
    expect(toast()).toMatchObject({ text: '2 Projects moved to Recently deleted.', action: { label: 'Undo' } })

    toast()!.action!.run()
    expect(deps.restoreRemoved).toHaveBeenCalledOnce()
    expect(deps.undoDeleted).toHaveBeenCalledExactlyOnceWith(['moth', 'owl'])
  })

  it('treats a selection of one as the single delete, and one of none as nothing', () => {
    const { deps, toast, onDeleteMany } = setup()
    onDeleteMany([])
    onDeleteMany(['gone'])
    expect(deps.keepDeleted).not.toHaveBeenCalled()
    onDeleteMany(['owl'])
    expect(deps.removeProject).toHaveBeenCalledExactlyOnceWith('owl')
    expect(toast()).toMatchObject({ text: '“Owl” moved to Recently deleted.' })
  })
})
