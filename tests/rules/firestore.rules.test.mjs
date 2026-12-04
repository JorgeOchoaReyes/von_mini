// Firestore security rules, against the real emulator. Run: npm run test:rules
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, query, where, orderBy, limit, increment, runTransaction, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vonmini',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

const google = (uid, extra = {}) => env.authenticatedContext(uid, { email: `${uid}@gmail.com`, email_verified: true, ...extra }).firestore();
const anon = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const admin = (uid = 'boss') => google(uid, { admin: true });
const nobody = () => env.unauthenticatedContext().firestore();

const meta = (over = {}) => ({ title: 'Snake', description: 'Eat apples', emoji: '🐍', accent: 'green', kind: 'game', authorName: 'Ana', hasCode: true, updatedAt: serverTimestamp(), ...over });
const fresh = (uid) => ({ ...meta(), authorUid: uid, likes: 0, reports: 0, status: 'live', createdAt: serverTimestamp(), v: 1 });
const payload = { spec: { name: 'Snake', emoji: '🐍', accent: 'green', components: [] }, html: '<html></html>', request: 'a snake game' };

async function publishAs(db, uid, id = 'listing00001') {
  const b = writeBatch(db);
  b.set(doc(db, 'listings', id), fresh(uid));
  b.set(doc(db, 'listings', id, 'payload', 'app'), payload);
  await b.commit();
  return id;
}
async function seed(data) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const [path, value] of Object.entries(data)) await setDoc(doc(ctx.firestore(), path), value);
  });
}

test('a signed-in member publishes; anonymous people and strangers cannot', async () => {
  await assertSucceeds(publishAs(google('ana'), 'ana'));
  await assertFails(publishAs(anon('ghost'), 'ghost', 'listing00002'));
  // Can't publish as someone else, or with likes already on it, or hidden/odd status.
  await assertFails(setDoc(doc(google('bob'), 'listings', 'listing00003'), fresh('ana')));
  await assertFails(setDoc(doc(google('bob'), 'listings', 'listing00004'), { ...fresh('bob'), likes: 99 }));
  await assertFails(setDoc(doc(google('bob'), 'listings', 'listing00005'), { ...fresh('bob'), kind: 'virus' }));
  await assertFails(setDoc(doc(google('bob'), 'listings', 'listing00006'), { ...fresh('bob'), extra: 1 }));
});

test('code over 600 KB is refused', async () => {
  const db = google('ana');
  const b = writeBatch(db);
  b.set(doc(db, 'listings', 'big0000001'), fresh('ana'));
  b.set(doc(db, 'listings', 'big0000001', 'payload', 'app'), { ...payload, html: 'x'.repeat(600_001) });
  await assertFails(b.commit());
});

test('blocked people cannot publish; only admins block', async () => {
  await assertFails(setDoc(doc(google('ana'), 'blocked', 'bob'), { at: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(admin(), 'blocked', 'bob'), { at: serverTimestamp() }));
  await assertFails(publishAs(google('bob'), 'bob'));
});

test('only the author republishes, and cannot touch likes, reports or status', async () => {
  await publishAs(google('ana'), 'ana');
  await assertSucceeds(updateDoc(doc(google('ana'), 'listings', 'listing00001'), meta({ title: 'Snake 2' })));
  await assertFails(updateDoc(doc(google('bob'), 'listings', 'listing00001'), meta({ title: 'Mine now' })));
  await assertFails(updateDoc(doc(google('ana'), 'listings', 'listing00001'), { likes: 500 }));
  await assertFails(updateDoc(doc(google('ana'), 'listings', 'listing00001'), { status: 'live', reports: 0 }));
  await assertFails(setDoc(doc(google('bob'), 'listings', 'listing00001', 'payload', 'app'), payload));
});

test('likes: one per person, and the count can only follow them', async () => {
  await publishAs(google('ana'), 'ana');
  const like = (db, uid, up) => {
    const b = writeBatch(db);
    const ref = doc(db, 'listings', 'listing00001', 'likes', uid);
    if (up) b.set(ref, { at: serverTimestamp() });
    else b.delete(ref);
    b.update(doc(db, 'listings', 'listing00001'), { likes: increment(up ? 1 : -1) });
    return b.commit();
  };
  await assertSucceeds(like(google('bob'), 'bob', true));
  await assertFails(like(google('bob'), 'bob', true)); // twice
  await assertFails(like(anon('ghost'), 'ghost', true)); // not signed in
  await assertFails(updateDoc(doc(google('eve'), 'listings', 'listing00001'), { likes: increment(1) })); // count alone
  await assertSucceeds(like(google('bob'), 'bob', false));
  let snap;
  await env.withSecurityRulesDisabled(async (ctx) => { snap = await getDoc(doc(ctx.firestore(), "listings", "listing00001")); });
  assert.equal(snap.data().likes, 0);
});

test('reports: one per person; the third hides the listing from everyone but its author and admins', async () => {
  await publishAs(google('ana'), 'ana');
  const reportAs = (uid) => {
    const db = google(uid);
    return runTransaction(db, async (tx) => {
      const ref = doc(db, 'listings', 'listing00001');
      const l = await tx.get(ref);
      const reports = l.data().reports + 1;
      tx.set(doc(db, 'listings', 'listing00001', 'reports', uid), { reason: 'Spam or scam', at: serverTimestamp() });
      tx.update(ref, { reports, status: reports >= 3 ? 'hidden' : 'live' });
    });
  };
  await assertSucceeds(reportAs('r1'));
  await assertFails(reportAs('r1')); // again
  // A report can't sneak in a hide early, or skip the count.
  const db = google('r2');
  const b = writeBatch(db);
  b.set(doc(db, 'listings', 'listing00001', 'reports', 'r2'), { reason: 'x', at: serverTimestamp() });
  b.update(doc(db, 'listings', 'listing00001'), { reports: 2, status: 'hidden' });
  await assertFails(b.commit());
  await assertSucceeds(reportAs('r2'));
  await assertSucceeds(reportAs('r3'));
  await assertFails(getDoc(doc(google('bob'), 'listings', 'listing00001')));
  await assertFails(getDoc(doc(google('bob'), 'listings', 'listing00001', 'payload', 'app')));
  await assertSucceeds(getDoc(doc(google('ana'), 'listings', 'listing00001')));
  await assertSucceeds(getDoc(doc(admin(), 'listings', 'listing00001')));
  // An admin restores it.
  await assertFails(updateDoc(doc(google('ana'), 'listings', 'listing00001'), { status: 'live', reports: 0 }));
  await assertSucceeds(updateDoc(doc(admin(), 'listings', 'listing00001'), { status: 'live', reports: 0 }));
  await assertSucceeds(getDoc(doc(google('bob'), 'listings', 'listing00001', 'payload', 'app')));
});

test('anyone can browse live listings; only admins list hidden ones', async () => {
  await publishAs(google('ana'), 'ana');
  const live = (db) => getDocs(query(collection(db, 'listings'), where('status', '==', 'live'), orderBy('createdAt', 'desc'), limit(60)));
  await assertSucceeds(live(nobody()));
  await assertSucceeds(live(anon('ghost')));
  await assertFails(getDocs(query(collection(nobody(), 'listings'), limit(60))));
  await assertFails(getDocs(query(collection(google('bob'), 'listings'), where('status', '==', 'hidden'))));
  await assertSucceeds(getDocs(query(collection(admin(), 'listings'), where('status', '==', 'hidden'))));
});

test('authors and admins remove listings; others cannot', async () => {
  await publishAs(google('ana'), 'ana', 'listing00001');
  await publishAs(google('ana'), 'ana', 'listing00002');
  const remove = (db, id) => {
    const b = writeBatch(db);
    b.delete(doc(db, 'listings', id, 'payload', 'app'));
    b.delete(doc(db, 'listings', id));
    return b.commit();
  };
  await assertFails(remove(google('bob'), 'listing00001'));
  await assertSucceeds(remove(google('ana'), 'listing00001'));
  await assertSucceeds(remove(admin(), 'listing00002'));
});

test('admin is a token claim: nobody can write it into the database', async () => {
  await assertFails(setDoc(doc(google('ana'), 'admins', 'ana@gmail.com'), { x: 1 }));
  await assertFails(setDoc(doc(google('ana'), 'profiles', 'ana'), { name: 'Ana', admin: true, updatedAt: serverTimestamp() }));
});

test('publish names: members set their own, 2 to 24 characters', async () => {
  await assertSucceeds(setDoc(doc(google('ana'), 'profiles', 'ana'), { name: 'Ana', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(google('ana'), 'profiles', 'bob'), { name: 'Bob', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(anon('ghost'), 'profiles', 'ghost'), { name: 'Ghost', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(google('ana'), 'profiles', 'ana'), { name: 'A', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(nobody(), 'profiles', 'ana')));
});

test('the usage counter still works: +1 a day, up to 30, own counter only', async () => {
  const db = anon('ghost');
  await assertSucceeds(setDoc(doc(db, 'usage', 'ghost'), { count: 1, at: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(db, 'usage', 'ghost'), { count: 2, at: serverTimestamp() }));
  await assertFails(setDoc(doc(db, 'usage', 'ghost'), { count: 1, at: serverTimestamp() }));
  await assertFails(setDoc(doc(db, 'usage', 'ghost'), { count: 9, at: serverTimestamp() }));
  await assertFails(setDoc(doc(google('bob'), 'usage', 'ghost'), { count: 3, at: serverTimestamp() }));
  await seed({ 'usage/full': { count: 30, at: new Date() } });
  await assertFails(setDoc(doc(anon('full'), 'usage', 'full'), { count: 31, at: serverTimestamp() }));
});
