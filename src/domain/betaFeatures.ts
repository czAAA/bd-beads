// Removing a feature from the list removes all its Beta chips.

export type BetaFeature = 'convertImage' | 'customFrames' | 'customFrameExports'

const BETA_FEATURES: readonly BetaFeature[] = ['convertImage', 'customFrames', 'customFrameExports']

export function isBeta(feature: BetaFeature, features: readonly BetaFeature[] = BETA_FEATURES): boolean {
  return features.includes(feature)
}

export function betaSubject(name: string): string {
  return `${name} (beta)`
}

export function customFrameName(starter: string): string {
  return `Custom frame: ${starter}`
}

/** Every shape but the Fringe earring. */
export function customFrameInBeta(shape: string | undefined): boolean {
  return shape !== undefined && shape !== 'fringeEarring'
}
