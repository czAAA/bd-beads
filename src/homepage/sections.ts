import type { Component } from 'vue'

export interface HomepageSection {
  /** What finds the section, never its place. */
  id: string
  /** Also its step's name on the Progress bar. */
  heading: string
  /** Its step's name where the heading is a sentence. */
  step?: string
  /** Over the section as its title, inside what it shows, or only to screen readers. */
  title: 'above' | 'inside' | 'hidden'
  /** In the middle of its room. */
  centred?: boolean
  /** `with` is the props and listeners it takes, read as the page draws it. */
  shows: Component
  with?: () => Record<string, unknown>
}

export function stepName(section: Pick<HomepageSection, 'heading' | 'step'>): string {
  return section.step ?? section.heading
}
