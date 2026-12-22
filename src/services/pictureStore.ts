import { projectKeyedStore, type ProjectKeyedStore } from './deviceDatabase'

export type PictureStore = ProjectKeyedStore<Blob>

export const browserPictureStore: PictureStore = projectKeyedStore('reference-images', (value): value is Blob => value instanceof Blob)
