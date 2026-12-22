export type PrintCode = typeof import('./printCode')

export const loadPrintCode = (): Promise<PrintCode> => import('./printCode')
