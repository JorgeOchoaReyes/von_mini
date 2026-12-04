/**
 * AI pictures: drawn by a Gemini image model in the cloud through Firebase AI Logic.
 *
 * They cost a few cents each and need the paid tier, so they're switchable from Remote Config
 * (`images`), use the cloud allowance like any cloud request, and are capped per person per day
 * (`daily_images`). Gemini Nano can't draw, so there's no on-device path: offline or in private
 * mode, callers fall back to what they did before (a drawing in code, or a plain answer).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAdmin } from '../auth/account';

import { engine } from '../ai/engineSelect';
import { DailyLimitError, reserveCloudRequest } from '../usage/cloudQuota';
import { local, type RouteContext } from '../ai/hybrid';
import type { ImageData } from '../ai/types';
import { rcBool, rcString } from '../remote/remoteConfig';
import { keepImage } from './photos';

const KEY = 'vm:images-today';

export interface Picture extends ImageData {
  uri: string;
}

/** Why pictures can't be drawn right now, in plain words, or null if they can. */
export function picturesProblem(ctx: RouteContext): string | null {
  if (!rcBool('images')) return 'Drawing pictures is switched off right now.';
  if (!engine.supportsImages?.() || !engine.generateImage) return 'Drawing pictures needs the newest version of von mini. Install it from the latest release.';
  if (local(ctx)) return ctx.online ? 'Drawing pictures needs the cloud. Turn off Private mode to draw.' : 'Drawing pictures needs the internet.';
  return null;
}

const today = () => new Date().toISOString().slice(0, 10);

async function usedToday(): Promise<number> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { day: string; n: number } | null;
    return raw && raw.day === today() ? raw.n : 0;
  } catch {
    return 0;
  }
}

/** Pictures left today on this phone. */
export async function picturesLeft(): Promise<number> {
  if (isAdmin()) return Infinity;
  const cap = Math.max(0, parseInt(rcString('daily_images'), 10) || 0);
  return Math.max(0, cap - (await usedToday()));
}

/**
 * Draws one picture. `references` (earlier pictures or a photo) keep a character or style the
 * same. Throws a plain message when pictures aren't available or today's are used up.
 */
export async function drawPicture(prompt: string, ctx: RouteContext, references: ImageData[] = []): Promise<Picture> {
  const problem = picturesProblem(ctx);
  if (problem) throw new Error(problem);
  if ((await picturesLeft()) <= 0) {
    throw new Error(`You’ve drawn today’s ${rcString('daily_images')} pictures. More tomorrow.`);
  }
  if (!(await reserveCloudRequest())) throw new DailyLimitError();
  const r = await engine.generateImage!(prompt.slice(0, 2000), { model: rcString('image_model'), references: references.slice(0, 3) });
  const img = r.images[0];
  if (!img) throw new Error(r.text.trim() || 'Gemini didn’t draw a picture for that. Try describing it differently.');
  await AsyncStorage.setItem(KEY, JSON.stringify({ day: today(), n: (await usedToday()) + 1 })).catch(() => undefined);
  return { ...img, uri: keepImage(img) };
}
