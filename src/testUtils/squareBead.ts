import { beadPitchMm, type Bead } from '../domain/beads'

/** For tests of what a Bead's width alone decides, where a real outline would leave a gap at every corner. */
export function squareBead(bead: Bead): Bead {
  return { ...bead, heightMm: beadPitchMm(bead), formFactor: { ...bead.formFactor, roundness: 0 } }
}

/** A Frame woven in it draws shorter than the rows it names on a Canvas in the original. */
export function scaledBead(bead: Bead, scale: number): Bead {
  return { ...bead, widthMm: bead.widthMm * scale, heightMm: bead.heightMm * scale, ...(bead.widthCorrectionMm === undefined ? {} : { widthCorrectionMm: bead.widthCorrectionMm * scale }) }
}
