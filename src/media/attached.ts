/**
 * Photos attached to a request for an app's code: kept per app until the code writer that uses
 * them has finished (a build from Home, or a change in the app's chat). In memory only: a photo
 * is part of one request, not of the app.
 */
import type { ImageData } from '../ai/types';

const attached = new Map<string, ImageData[]>();

export function attachPhotos(appId: string, photos: ImageData[]) {
  if (photos.length) attached.set(appId, photos.slice(0, 3).map(({ mimeType, data }) => ({ mimeType, data })));
}

export const attachedPhotos = (appId: string): ImageData[] | undefined => attached.get(appId);

export function clearPhotos(appId: string) {
  attached.delete(appId);
}
