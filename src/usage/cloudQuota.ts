/**
 * Daily cloud AI allowance, per person.
 *
 * On-device requests (Gemini Nano) are free and never counted. Each user action that goes to
 * Gemini in the cloud (building an app, a chat change, an AI button in an app set to the cloud,
 * writing a custom app) uses one request from today's allowance, whatever retries it needs.
 *
 * The count lives in Firestore at `usage/{uid}` ({ count, at }), keyed by the same anonymous
 * Firebase identity used for sharing. The security rules (firestore.rules) are what enforce the
 * limit: they only accept "one more than before, same UTC day" or "1 on a new UTC day", never more
 * than DAILY_CLOUD_LIMIT, with `at` stamped by the server. So the client can't reset or skip ahead.
 *
 * A local copy (AsyncStorage) makes the meter instant and keeps counting where Firebase isn't
 * configured (local development). If Firestore can't be reached, the request is allowed and
 * counted locally: Gemini is almost certainly unreachable too, and a flaky connection shouldn't
 * block someone who still has requests left.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, runTransaction, serverTimestamp, Timestamp } from 'firebase/firestore';
import { useEffect, useSyncExternalStore } from 'react';

import { isAdmin } from '../auth/account';
import { firebaseConfigured } from '../firebase/app';
import { currentUser, firestore } from '../firebase/services';

/** Cloud requests per person per UTC day. Must match DAILY_CLOUD_LIMIT in firestore.rules. */
export const DAILY_CLOUD_LIMIT = 30;

const KEY = 'vonmini.cloudUsage.v1';
const SERVER_MS = 6_000;

export interface CloudUsage {
  /** UTC day the count belongs to, e.g. "2026-11-28". */
  day: string;
  used: number;
  limit: number;
  /** When today's allowance starts over (next UTC midnight), in ms since the epoch. */
  resetsAt: number;
}

const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);
const nextUtcMidnight = (t: number) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

let state = { day: utcDay(Date.now()), used: 0 };
const listeners = new Set<() => void>();
let snapshot: CloudUsage = toUsage();

function toUsage(): CloudUsage {
  const now = Date.now();
  const used = state.day === utcDay(now) ? state.used : 0;
  return { day: utcDay(now), used, limit: DAILY_CLOUD_LIMIT, resetsAt: nextUtcMidnight(now) };
}

function set(day: string, used: number) {
  state = { day, used: Math.max(0, Math.min(DAILY_CLOUD_LIMIT, used)) };
  void AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
  publish();
}

function publish() {
  const next = toUsage();
  if (next.day !== snapshot.day || next.used !== snapshot.used) snapshot = next;
  listeners.forEach((l) => l());
}

const ready: Promise<void> = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as { day?: unknown; used?: unknown }) : null;
    if (saved && typeof saved.day === 'string' && typeof saved.used === 'number') {
      state = { day: saved.day, used: saved.used };
      publish();
    }
  })
  .catch(() => undefined);

export function getCloudUsage(): CloudUsage {
  return toUsage();
}

/** The person ran out of cloud requests for today. */
export class DailyLimitError extends Error {
  constructor() {
    super(
      `You’ve used today’s ${DAILY_CLOUD_LIMIT} cloud AI requests. They start over ${resetPhrase(nextUtcMidnight(Date.now()))}. Your apps, your saved entries and anything that runs on this device keep working.`,
    );
    this.name = 'DailyLimitError';
  }
}

/** "at 4:00 PM" today, or "tomorrow at 1:00 AM". */
export function resetPhrase(at: number): string {
  const time = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return new Date(at).toDateString() === new Date().toDateString() ? `at ${time}` : `tomorrow at ${time}`;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('usage server timeout')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

const isDenied = (e: unknown) => /permission|insufficient/i.test(e instanceof Error ? e.message : String(e));

type Stored = { count?: unknown; at?: unknown };
const storedDay = (d: Stored | undefined) => (d?.at instanceof Timestamp ? utcDay(d.at.toMillis()) : null);
const storedCount = (d: Stored | undefined) => (typeof d?.count === 'number' ? d.count : 0);

/**
 * Takes one request from today's allowance. Resolves true if the cloud may be used, false if the
 * allowance is used up.
 */
export async function reserveCloudRequest(): Promise<boolean> {
  await ready;
  // Admins have no daily limit: nothing to count.
  if (isAdmin()) return true;
  const today = utcDay(Date.now());
  const local = toUsage();
  if (local.used >= DAILY_CLOUD_LIMIT) {
    // Ask the server before saying no: the local copy may be from yesterday by its clock.
    if (!firebaseConfigured) return false;
  }
  if (!firebaseConfigured) {
    set(today, local.used + 1);
    return true;
  }
  try {
    const user = await withTimeout(currentUser(), SERVER_MS);
    const db = firestore();
    const ref = doc(db, 'usage', user.uid);
    // Try what the local clock says first; if the rules disagree (the phone's clock is off near
    // midnight), try the other reading once. Two refusals mean the allowance is used up.
    const attempt = (assumeNewDay: boolean | null) =>
      runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const data = snap.exists() ? (snap.data() as Stored) : undefined;
        const newDay = assumeNewDay ?? storedDay(data) !== today;
        const count = newDay ? 1 : storedCount(data) + 1;
        if (count > DAILY_CLOUD_LIMIT) return { ok: false, count: storedCount(data) };
        tx.set(ref, { count, at: serverTimestamp() });
        return { ok: true, count };
      });
    let r: { ok: boolean; count: number };
    try {
      r = await withTimeout(attempt(null), SERVER_MS);
    } catch (e) {
      if (!isDenied(e)) throw e;
      const snap = await withTimeout(getDoc(ref), SERVER_MS);
      const guessedNewDay = storedDay(snap.exists() ? (snap.data() as Stored) : undefined) !== today;
      try {
        r = await withTimeout(attempt(!guessedNewDay), SERVER_MS);
      } catch (e2) {
        if (!isDenied(e2)) throw e2;
        r = { ok: false, count: DAILY_CLOUD_LIMIT };
      }
    }
    set(today, r.ok ? r.count : DAILY_CLOUD_LIMIT);
    return r.ok;
  } catch (e) {
    // Firestore unreachable or not set up: don't block, count it here.
    console.warn('Cloud usage counter unavailable, counting locally:', e instanceof Error ? e.message : e);
    if (local.used >= DAILY_CLOUD_LIMIT) return false;
    set(today, local.used + 1);
    return true;
  }
}

/** Reads today's count from Firestore (e.g. when Settings opens). Never throws. */
export async function refreshCloudUsage(): Promise<void> {
  await ready;
  if (!firebaseConfigured) return publish();
  try {
    const user = await withTimeout(currentUser(), SERVER_MS);
    const snap = await withTimeout(getDoc(doc(firestore(), 'usage', user.uid)), SERVER_MS);
    const data = snap.exists() ? (snap.data() as Stored) : undefined;
    const today = utcDay(Date.now());
    set(today, storedDay(data) === today ? storedCount(data) : 0);
  } catch {
    publish();
  }
}

/** Live view of today's usage; refreshes from Firestore when first shown. */
export function useCloudUsage(): CloudUsage {
  useEffect(() => {
    void refreshCloudUsage();
    // Roll the meter over at midnight UTC without waiting for another request.
    const t = setTimeout(publish, Math.max(1_000, nextUtcMidnight(Date.now()) - Date.now() + 1_000));
    return () => clearTimeout(t);
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
}
