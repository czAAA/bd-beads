/** jsdom has none. Install with `vi.stubGlobal`, and call `reset()` in afterEach so instances don't leak. */
export class FakeResizeObserver implements ResizeObserver {
  static instances: FakeResizeObserver[] = []

  private target: Element | undefined
  /** Which box the last observe() watches. */
  options: ResizeObserverOptions | undefined
  private readonly callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    FakeResizeObserver.instances.push(this)
  }

  observe(target: Element, options?: ResizeObserverOptions): void {
    this.target = target
    this.options = options
  }

  unobserve(): void {
    this.target = undefined
  }

  disconnect(): void {
    this.target = undefined
  }

  /** The one watching `target`. */
  static on(target: Element): FakeResizeObserver {
    return FakeResizeObserver.instances.find((observer) => observer.target === target)!
  }

  /** `border` is the border box. A no-op before observe() is called. */
  trigger(width: number, height: number, border: { width: number; height: number } = { width, height }): void {
    if (!this.target) {
      return
    }

    const rect = { width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0 } as DOMRectReadOnly
    const entry: ResizeObserverEntry = {
      target: this.target,
      contentRect: rect,
      borderBoxSize: [{ inlineSize: border.width, blockSize: border.height }] as unknown as ReadonlyArray<ResizeObserverSize>,
      contentBoxSize: [{ inlineSize: width, blockSize: height }] as unknown as ReadonlyArray<ResizeObserverSize>,
      devicePixelContentBoxSize: [] as unknown as ReadonlyArray<ResizeObserverSize>,
    }
    this.callback([entry], this)
  }

  static reset(): void {
    FakeResizeObserver.instances = []
  }
}
