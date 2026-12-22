import { inject, provide, type InjectionKey, type Ref } from 'vue'

/** Keeps a control where it is on the screen while the popover around it changes size: pressed again in the same
 * place, it undoes what the press did. The popover's placement owns it and hands it to the controls inside. */
export interface PlaceKeeper {
  /** Called just before the press changes the popover; the control stays there until `release`. */
  keep: (control: HTMLElement) => void
  release: () => void
  /** How far right of its own place the kept control has to sit to stay under the press, in its own px. */
  shift: Readonly<Ref<number>>
  /** More room above the popover than below, as it was last placed with nothing kept: where what the control opens
   * should go. */
  roomAbove: Readonly<Ref<boolean>>
}

const placeKeeperKey: InjectionKey<PlaceKeeper> = Symbol('placeKeeper')

export function providePlaceKeeper(keeper: PlaceKeeper) {
  provide(placeKeeperKey, keeper)
}

/** Absent (a host that places nothing, or mounted alone) means the control moves with its popover. */
export function usePlaceKeeper(): PlaceKeeper | undefined {
  return inject(placeKeeperKey, undefined)
}
