/**
 * Explore: apps, games and stories people publish for everyone to play and copy.
 *
 * Firestore (rules in firestore.rules):
 *   listings/{id}               what lists show: title, emoji, kind, author, likes, reports, status
 *   listings/{id}/payload/app   what runs: the design, its code and the idea it came from
 *   listings/{id}/likes/{uid}   one like per signed-in person; `likes` counts them
 *   listings/{id}/reports/{uid} one report per signed-in person; 3 hide the listing for review
 *   profiles/{uid}              the name someone publishes under
 *   blocked/{uid}               people an admin stopped from publishing
 *
 * Publishing, liking and reporting need a Google sign-in. Only the design and code are shared,
 * never entries, chats or photos. Code is cleaned when published and again when opened, since
 * the database can be written by anyone with a modified app (see sanitizeSharedHtml).
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { kindOf, type Kind } from '../ai/kind';
import { isCompleteHtml, sanitizeSharedHtml } from '../ai/htmlSafety';
import { getAccount } from '../auth/account';
import { firestore } from '../firebase/services';
import type { AppSpec } from '../spec/types';
import { sanitizeSpec } from '../spec/validate';
import { getApp, newId, pushVersion, saveApp, type SavedApp } from '../storage/store';

export type ListingStatus = 'live' | 'hidden';

export interface Listing {
  id: string;
  title: string;
  description: string;
  emoji: string;
  accent: string;
  kind: Kind;
  authorUid: string;
  authorName: string;
  likes: number;
  reports: number;
  status: ListingStatus;
  hasCode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ListingPayload {
  spec: AppSpec;
  html?: string;
  request: string;
}

export const REPORTS_TO_HIDE = 3;
export const REPORT_REASONS = ['Offensive or hateful', 'Sexual content', 'Violence or harm', 'Spam or scam', 'Copies someone else’s work', 'Doesn’t work'] as const;

/** Thrown when an action needs a Google sign-in; the screen offers it. */
export class SignInNeeded extends Error {
  constructor(what = 'do this') {
    super(`Sign in with Google to ${what}.`);
    this.name = 'SignInNeeded';
  }
}

/** A message people can act on, for any error from Explore. */
export function marketMessage(e: unknown): string {
  if (e instanceof SignInNeeded) return e.message;
  const code = (e as { code?: string } | null)?.code ?? '';
  if (code === 'permission-denied' || code === 'not-found') return 'This isn’t available. It may have been removed or hidden for review.';
  if (code === 'unavailable' || code === 'deadline-exceeded') return 'You’re offline. Explore needs an internet connection.';
  if (code === 'failed-precondition') return 'Explore isn’t set up yet on the server (a database index is missing).';
  return e instanceof Error ? e.message : String(e);
}

function me(what: string): string {
  const a = getAccount();
  if (!a.signedIn || !a.uid) throw new SignInNeeded(what);
  return a.uid;
}

const listingRef = (id: string) => doc(firestore(), 'listings', id);
const payloadRef = (id: string) => doc(firestore(), 'listings', id, 'payload', 'app');
const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);

function toListing(id: string, d: Record<string, unknown>): Listing {
  const kind = d.kind === 'game' || d.kind === 'story' ? d.kind : 'app';
  return {
    id,
    title: str(d.title, 60) || 'Untitled',
    description: str(d.description, 300),
    emoji: str(d.emoji, 8) || '✨',
    accent: str(d.accent, 20),
    kind,
    authorUid: str(d.authorUid, 128),
    authorName: str(d.authorName, 24) || 'Someone',
    likes: num(d.likes),
    reports: num(d.reports),
    status: d.status === 'hidden' ? 'hidden' : 'live',
    hasCode: d.hasCode === true,
    createdAt: ms(d.createdAt),
    updatedAt: ms(d.updatedAt),
  };
}

/* ---------------------------------- Author name ---------------------------------- */

export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 24);
export const validName = (name: string) => /^[\p{L}\p{N} ._'-]{2,24}$/u.test(cleanName(name));

export async function myPublishName(): Promise<string | null> {
  const uid = me('publish');
  const snap = await getDoc(doc(firestore(), 'profiles', uid));
  return snap.exists() ? str(snap.data().name, 24) || null : null;
}

export async function setPublishName(name: string): Promise<string> {
  const uid = me('publish');
  const clean = cleanName(name);
  if (!validName(clean)) throw new Error('Use 2 to 24 letters, numbers or spaces.');
  await setDoc(doc(firestore(), 'profiles', uid), { name: clean, updatedAt: serverTimestamp() });
  return clean;
}

/* ----------------------------------- Publishing ----------------------------------- */

/** What gets published: the design and code only, cleaned. */
export function payloadOf(app: SavedApp): ListingPayload {
  return {
    // JSON round trip: Firestore rejects `undefined` fields.
    spec: JSON.parse(JSON.stringify(app.spec)) as AppSpec,
    ...(app.html && isCompleteHtml(app.html) ? { html: sanitizeSharedHtml(app.html) } : {}),
    request: app.request.slice(0, 500),
  };
}

/**
 * Publishes an app, or republishes it to the same listing. Returns the listing id, which is
 * also saved on the app so the ⋯ menu can offer "Update" and "Unpublish".
 */
export async function publish(app: SavedApp, opts: { title: string; description: string; authorName: string }): Promise<string> {
  const uid = me('publish');
  const db = firestore();
  if ((await getDoc(doc(db, 'blocked', uid))).exists()) throw new Error('Your account can’t publish to Explore.');
  const payload = payloadOf(app);
  const meta = {
    title: opts.title.trim().slice(0, 60) || app.spec.name,
    description: opts.description.trim().slice(0, 300),
    emoji: app.spec.emoji.slice(0, 8),
    accent: app.spec.accent,
    kind: kindOf(`${app.request} ${app.spec.name}`) as Kind,
    authorName: cleanName(opts.authorName),
    hasCode: !!payload.html,
    updatedAt: serverTimestamp(),
  };
  // Republish to the same listing when it's still ours.
  if (app.listingId) {
    const existing = await getDoc(listingRef(app.listingId)).catch(() => null);
    if (existing?.exists() && existing.data().authorUid === uid) {
      const batch = writeBatch(db);
      batch.update(listingRef(app.listingId), meta);
      batch.set(payloadRef(app.listingId), payload);
      await batch.commit();
      return app.listingId;
    }
  }
  const id = doc(collection(db, 'listings')).id;
  const batch = writeBatch(db);
  batch.set(listingRef(id), { ...meta, authorUid: uid, likes: 0, reports: 0, status: 'live', createdAt: serverTimestamp(), v: 1 });
  batch.set(payloadRef(id), payload);
  await batch.commit();
  await saveApp({ ...app, listingId: id });
  return id;
}

/** Removes a listing (its author, or an admin). */
export async function unpublish(id: string): Promise<void> {
  me('unpublish');
  const batch = writeBatch(firestore());
  batch.delete(payloadRef(id));
  batch.delete(listingRef(id));
  await batch.commit();
}

/** Forgets the listing on the local app (after unpublishing). */
export async function forgetListing(appId: string) {
  const app = await getApp(appId);
  if (app?.listingId) await saveApp({ ...app, listingId: undefined });
}

/* ------------------------------------ Browsing ------------------------------------ */

export type Sort = 'new' | 'popular';

/** The newest or most liked live listings. Admins can list the hidden ones for review. */
export async function listListings(sort: Sort, status: ListingStatus = 'live'): Promise<Listing[]> {
  const q =
    status === 'hidden'
      ? query(collection(firestore(), 'listings'), where('status', '==', 'hidden'), limit(100))
      : query(collection(firestore(), 'listings'), where('status', '==', 'live'), orderBy(sort === 'popular' ? 'likes' : 'createdAt', 'desc'), limit(60));
  const snap = await getDocs(q);
  return snap.docs.map((d) => toListing(d.id, d.data()));
}

export async function getListing(id: string): Promise<Listing | null> {
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return null;
  const snap = await getDoc(listingRef(id));
  return snap.exists() ? toListing(snap.id, snap.data()) : null;
}

/** What runs. Checked like model output, since anyone could have written it. */
export async function getPayload(id: string): Promise<ListingPayload> {
  const snap = await getDoc(payloadRef(id));
  if (!snap.exists()) throw new Error('This app is no longer available.');
  const d = snap.data();
  const html = typeof d.html === 'string' && d.html ? sanitizeSharedHtml(d.html) : undefined;
  return { spec: sanitizeSpec(d.spec), ...(html ? { html } : {}), request: str(d.request, 500) };
}

/** Saves a copy to My apps: it's theirs to change, and its data stays on their phone. */
export async function addCopy(listing: Listing, payload: ListingPayload): Promise<SavedApp> {
  const app: SavedApp = {
    id: newId(),
    request: payload.request || `${listing.title}, from Explore`,
    spec: payload.spec,
    // The code is already written for this design: don't write it again.
    ...(payload.html ? { html: payload.html, htmlFor: payload.spec.code ?? '-' } : {}),
    builtWith: 'starter',
    ...(listing.kind === 'game' ? { arcade: true } : {}),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await saveApp(app);
  await pushVersion(app.id, app.spec, [`Copied from Explore: ${listing.title} by ${listing.authorName}.`], 'build', 'starter');
  return app;
}

/* --------------------------------- Likes and reports --------------------------------- */

export async function hasLiked(id: string): Promise<boolean> {
  const a = getAccount();
  if (!a.signedIn || !a.uid) return false;
  return (await getDoc(doc(firestore(), 'listings', id, 'likes', a.uid))).exists();
}

/** Likes or unlikes; the count changes in the same write, which the rules check. */
export async function setLiked(id: string, like: boolean): Promise<void> {
  const uid = me('like apps');
  const batch = writeBatch(firestore());
  const ref = doc(firestore(), 'listings', id, 'likes', uid);
  if (like) batch.set(ref, { at: serverTimestamp() });
  else batch.delete(ref);
  batch.update(listingRef(id), { likes: increment(like ? 1 : -1) });
  await batch.commit();
}

/** Reports a listing once per person; the third report hides it until an admin looks. */
export async function report(id: string, reason: string): Promise<void> {
  const uid = me('report apps');
  const db = firestore();
  const ref = doc(db, 'listings', id, 'reports', uid);
  await runTransaction(db, async (tx) => {
    const [listing, mine] = await Promise.all([tx.get(listingRef(id)), tx.get(ref)]);
    if (!listing.exists()) throw new Error('This app is no longer available.');
    if (mine.exists()) throw new Error('You already reported this app. Thanks, an admin will look at it.');
    const reports = num(listing.data().reports) + 1;
    const status = listing.data().status === 'hidden' || reports >= REPORTS_TO_HIDE ? 'hidden' : 'live';
    tx.set(ref, { reason: reason.slice(0, 60), at: serverTimestamp() });
    tx.update(listingRef(id), { reports, status });
  });
}

/* ------------------------------------- Admins ------------------------------------- */

/** Hides or restores a listing. Restoring clears its report count. */
export async function setStatus(id: string, status: ListingStatus): Promise<void> {
  await updateDoc(listingRef(id), status === 'live' ? { status, reports: 0 } : { status });
}

/** Stops someone from publishing (their existing listings stay until hidden or removed). */
export async function setBlocked(uid: string, blocked: boolean): Promise<void> {
  const ref = doc(firestore(), 'blocked', uid);
  if (blocked) await setDoc(ref, { at: serverTimestamp() });
  else await deleteDoc(ref);
}

export async function isBlocked(uid: string): Promise<boolean> {
  return (await getDoc(doc(firestore(), 'blocked', uid))).exists();
}
