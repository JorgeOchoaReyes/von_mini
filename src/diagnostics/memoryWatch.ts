/**
 * Watches von mini's Java memory on Android. When it runs high, it frees what it can (cached AI
 * models, then a collection) before Android closes the app. It also keeps a short trail of
 * which screen was open and how much memory was in use, saved with the crash notes, so if von
 * mini is closed for lack of memory, the next launch can say where it grew.
 */
import { AppState, Platform } from 'react-native';

import NanoBridge from '../../modules/nano-bridge';
import { noteMemory } from './crashNotes';

const SAMPLE_MS = 15_000;
/** Above this share of the limit, free what can be freed (at most once a minute). */
const HIGH = 0.75;
const TRAIL = 8;

let screen = '/';
let trail: { screen: string; mb: number }[] = [];
let lastTrim = 0;
let timer: ReturnType<typeof setInterval> | null = null;

const MB = 1_048_576;

function read(): { used: number; max: number } | null {
  try {
    return NanoBridge?.memoryUsage?.() ?? null;
  } catch {
    return null;
  }
}

function sample() {
  const m = read();
  if (!m || !m.max) return;
  const mb = Math.round(m.used / MB);
  const last = trail[trail.length - 1];
  // One entry per screen visit, updated with the highest reading while there.
  if (last && last.screen === screen) last.mb = Math.max(last.mb, mb);
  else trail = [...trail, { screen, mb }].slice(-TRAIL);
  if (m.used / m.max > HIGH && Date.now() - lastTrim > 60_000) {
    lastTrim = Date.now();
    try {
      NanoBridge?.trimMemory?.();
    } catch {
      // Older APK: nothing to free from here.
    }
    console.warn(`Memory high: ${mb} of ${Math.round(m.max / MB)} MB on ${screen}; freed caches`);
  }
  noteMemory({ mb, maxMb: Math.round(m.max / MB), trail });
}

/** Starts watching (Android with a newer APK only). */
export function startMemoryWatch() {
  if (Platform.OS !== 'android' || timer || !NanoBridge?.memoryUsage) return;
  sample();
  timer = setInterval(() => {
    if (AppState.currentState === 'active') sample();
  }, SAMPLE_MS);
}

/** The screen now open (its route), for the trail. */
export function noteScreen(path: string) {
  if (path === screen) return;
  screen = path;
  if (timer) sample();
}
