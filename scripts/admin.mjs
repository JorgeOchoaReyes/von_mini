#!/usr/bin/env node
/**
 * Grants or removes admin (no daily limits, Explore moderation) for a von mini account.
 *
 * Admin is a Firebase Auth custom claim, `admin: true`, inside the person's sign-in token. Only the
 * Admin SDK can set it, so nobody can make themselves an admin from the app, and the Firestore
 * rules can trust it without reading the database.
 *
 * Setup, once: Firebase console → Project settings → Service accounts → Generate new private key.
 * Save the file OUTSIDE this repo (or as service-account.json here, which git ignores).
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=path/to/key.json node scripts/admin.mjs grant someone@gmail.com
 *   GOOGLE_APPLICATION_CREDENTIALS=path/to/key.json node scripts/admin.mjs revoke someone@gmail.com
 *   GOOGLE_APPLICATION_CREDENTIALS=path/to/key.json node scripts/admin.mjs list
 *
 * The person must have signed in with Google in the app at least once. They see the change the
 * next time they open the app.
 */
import { existsSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const [action, email] = process.argv.slice(2);
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && existsSync('service-account.json')) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = 'service-account.json';
}
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to a service account key (see the top of this file).');
  process.exit(1);
}
initializeApp({ credential: applicationDefault() });
const auth = getAuth();

async function setAdmin(address, admin) {
  const user = await auth.getUserByEmail(address.trim().toLowerCase());
  const claims = { ...(user.customClaims ?? {}) };
  if (admin) claims.admin = true;
  else delete claims.admin;
  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${admin ? 'Granted' : 'Removed'} admin: ${user.email} (${user.uid})`);
}

async function listAdmins() {
  let next;
  let n = 0;
  do {
    const page = await auth.listUsers(1000, next);
    for (const u of page.users) {
      if (u.customClaims?.admin === true) {
        console.log(`${u.email ?? '(no email)'}  ${u.uid}`);
        n++;
      }
    }
    next = page.pageToken;
  } while (next);
  console.log(`${n} admin${n === 1 ? '' : 's'}`);
}

try {
  if (action === 'grant' && email) await setAdmin(email, true);
  else if (action === 'revoke' && email) await setAdmin(email, false);
  else if (action === 'list') await listAdmins();
  else {
    console.error('Usage: node scripts/admin.mjs grant <email> | revoke <email> | list');
    process.exit(1);
  }
} catch (e) {
  console.error(e.code === 'auth/user-not-found' ? `No account with that email. They need to sign in with Google in the app first.` : e.message);
  process.exit(1);
}
