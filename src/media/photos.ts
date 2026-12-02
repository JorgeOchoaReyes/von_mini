/**
 * Photos for the AI: taken with the camera or picked from the library, shrunk to a size Gemini
 * reads well (1280 px on the long side, JPEG), and kept on the device.
 *
 * A photo is used two ways: shown in the app (`uri`) and sent to the model (`data`, base64). On a
 * phone the file is copied into the app's documents so it survives restarts; on the web the image
 * stays a data URL.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { ImageData } from '../ai/types';

export interface Photo extends ImageData {
  /** Where to show it from: a file on the phone, or a data URL on the web. */
  uri: string;
  width: number;
  height: number;
}

const MAX_SIDE = 1280;
const QUALITY = 0.7;

/** Saves base64 image data on the device and returns a uri to show it from. */
export function keepImage(img: ImageData): string {
  if (Platform.OS === 'web') return `data:${img.mimeType};base64,${img.data}`;
  const dir = new Directory(Paths.document, 'photos');
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = img.mimeType.includes('png') ? 'png' : img.mimeType.includes('svg') ? 'svg' : 'jpg';
  const file = new File(dir, `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`);
  file.write(img.data, { encoding: 'base64' });
  return file.uri;
}

/** Reads a kept image back as base64, for sending it to the model again. */
export async function readImage(uri: string): Promise<ImageData | null> {
  try {
    if (uri.startsWith('data:')) {
      const [head, data] = uri.split(',', 2);
      return { mimeType: head.slice(5).split(';')[0] || 'image/jpeg', data };
    }
    const data = await new File(uri).base64();
    return { mimeType: uri.endsWith('.png') ? 'image/png' : 'image/jpeg', data };
  } catch {
    return null;
  }
}

/** Removes a kept image (when its message or app is deleted). */
export function forgetImage(uri: string) {
  if (uri.startsWith('data:')) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone.
  }
}

/**
 * Takes a photo or picks one from the library. Resolves null if the person cancels; throws with a
 * plain message if the camera isn't allowed.
 */
export async function pickPhoto(source: 'camera' | 'library'): Promise<Photo | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('von mini needs the camera to take a photo. Allow it in your phone’s settings.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 0.9 };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  // Shrink it: a phone photo is several MB, which is slow to send and costs more to read.
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await ctx.renderAsync();
  const out = await image.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG, base64: true });
  if (!out.base64) throw new Error('The photo couldn’t be read.');
  const img = { mimeType: 'image/jpeg', data: out.base64 };
  return { ...img, uri: keepImage(img), width: out.width, height: out.height };
}
