/**
 * Optional Google sign-in, and admin status.
 *
 * Everyone starts with an anonymous Firebase identity (see src/firebase/services.ts). Signing in
 * links Google to that same identity, so the usage count and shared apps carry over. Signing in is
 * never required to use the app; paid features will require it.
 *
 * Admins have no daily limits. An admin is a person whose verified Google email has a document at
 * `admins/<email>` in Firestore, created by the project owner in the Firebase console. The security
 * rules let each person read only their own admin document, so nobody can make themselves one.
 *
 * Google sign-in is a native module that APKs from before v0.8.0 don't have. It's only loaded when
 * the phone has it, so this update is safe on older APKs (which show "update to sign in").
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleAuthProvider, linkWithCredential, onAuthStateChanged, signInWithCredential, signOut as firebaseSignOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useSyncExternalStore } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';

import { firebaseConfigured } from '../firebase/app';
import { currentUser, firestore, getAuthInstance } from '../firebase/services';
import { rcString } from '../remote/remoteConfig';

export type Account = {
  /** Signed in with Google (not just the anonymous identity). */
  signedIn: boolean;
  email?: string;
  name?: string;
  photo?: string;
  /** No daily limits (see above). */
  admin: boolean;
};

/** Why signing in isn't possible on this phone, or null when it is. */
export function signInProblem(): string | null {
  if (Platform.OS === 'web') return 'Sign in from the Android app.';
  if (!firebaseConfigured) return 'Sign-in isn’t set up in this build.';
  if (!googleModule()) return 'Install the latest von mini APK to sign in.';
  if (!rcString('google_web_client_id').trim()) return 'Google sign-in isn’t set up yet.';
  return null;
}

type GoogleLib = typeof import('@react-native-google-signin/google-signin');
let lib: GoogleLib | null | undefined;
function googleModule(): GoogleLib | null {
  if (lib !== undefined) return lib;
  // The JS package throws on import when the native module is missing (an older APK).
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
  lib = Platform.OS !== 'web' && TurboModuleRegistry.get('RNGoogleSignin') ? (require('@react-native-google-signin/google-signin') as GoogleLib) : null;
  return lib;
}

const ADMIN_KEY = 'vm:admin';
let account: Account = { signedIn: false, admin: false };
const listeners = new Set<() => void>();

function publish(next: Account) {
  account = next;
  listeners.forEach((l) => l());
}

/** Whether this person has no limits right now. */
export const isAdmin = () => account.admin;
export const getAccount = () => account;

export function useAccount(): Account {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => account,
    () => account,
  );
}

/** Reads whether `user` is an admin. Keeps the last known answer when Firestore can't be reached. */
async function checkAdmin(user: User): Promise<boolean> {
  const email = user.email?.toLowerCase();
  if (user.isAnonymous || !email) return false;
  try {
    // A fresh token, so the security rules see the email the account just gained.
    await user.getIdToken(true);
    const snap = await getDoc(doc(firestore(), 'admins', email));
    const admin = snap.exists();
    void AsyncStorage.setItem(ADMIN_KEY, JSON.stringify({ uid: user.uid, admin })).catch(() => undefined);
    return admin;
  } catch (e) {
    console.warn('Could not check admin status:', e instanceof Error ? e.message : e);
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(ADMIN_KEY)) ?? 'null') as { uid?: string; admin?: boolean } | null;
      return saved?.uid === user.uid && saved.admin === true;
    } catch {
      return false;
    }
  }
}

async function update(user: User | null) {
  if (!user || user.isAnonymous) {
    publish({ signedIn: false, admin: false });
    return;
  }
  const base = { signedIn: true, email: user.email ?? undefined, name: user.displayName ?? undefined, photo: user.photoURL ?? undefined };
  publish({ ...base, admin: account.admin });
  publish({ ...base, admin: await checkAdmin(user) });
}

let started = false;
/** Follows the signed-in account from launch. Cheap: Firebase Auth reads its saved session. */
export function startAccount() {
  if (started || !firebaseConfigured || Platform.OS === 'web') return;
  started = true;
  try {
    onAuthStateChanged(getAuthInstance(), (u) => void update(u));
  } catch (e) {
    console.warn('Account unavailable:', e instanceof Error ? e.message : e);
  }
}

/** Signs in with Google. Resolves false if the person cancelled. */
export async function signInWithGoogle(): Promise<boolean> {
  const problem = signInProblem();
  if (problem) throw new Error(problem);
  const { GoogleSignin, isSuccessResponse } = googleModule()!;
  GoogleSignin.configure({ webClientId: rcString('google_web_client_id').trim() });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return false;
  const idToken = res.data.idToken;
  if (!idToken) throw new Error('Google didn’t return a sign-in token. Check the web client ID in Remote Config.');
  const credential = GoogleAuthProvider.credential(idToken);
  const auth = getAuthInstance();
  const me = await currentUser();
  try {
    // Keep the same identity: usage and shared apps carry over.
    if (me.isAnonymous) await linkWithCredential(me, credential);
    else await signInWithCredential(auth, credential);
  } catch (e) {
    // This Google account was already used on another phone (or before a reinstall): switch to it.
    if ((e as { code?: string }).code === 'auth/credential-already-in-use') await signInWithCredential(auth, credential);
    else throw e;
  }
  await update(auth.currentUser);
  return true;
}

export async function signOutAccount(): Promise<void> {
  await googleModule()?.GoogleSignin.signOut().catch(() => null);
  await firebaseSignOut(getAuthInstance());
  void AsyncStorage.removeItem(ADMIN_KEY).catch(() => undefined);
  publish({ signedIn: false, admin: false });
}
