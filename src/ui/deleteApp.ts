/**
 * Deleting an app, from anywhere (the app's header, a long-press on Home, the actions menu).
 *
 * A ready-made app that the user changed is stored as their own copy; deleting that copy resets
 * it to the original, so it's offered as "Reset". An unchanged ready-made app has nothing to
 * delete. Everything the app stored goes with it: entries, chat, versions and reminders, and its
 * shared design in Firestore if it was shared.
 */
import { Alert, Platform } from 'react-native';

import { cancelRemindersForApp } from '../alerts/notifications';
import { STARTERS } from '../spec/starters';
import { unstar } from '../storage/stars';
import { deleteApp, type SavedApp } from '../storage/store';

export const isStarter = (app: SavedApp) => STARTERS.some((s) => s.id === app.id);
/** Starters ship with updatedAt 0; a saved (changed) copy gets a real timestamp. */
export const isChangedStarter = (app: SavedApp) => isStarter(app) && app.updatedAt > 0;
export const canDelete = (app: SavedApp) => !isStarter(app) || isChangedStarter(app);

async function removeEverything(app: SavedApp) {
  await cancelRemindersForApp(app.id);
  await deleteApp(app.id);
  // A reset ready-made app is still there, so it keeps its star.
  if (!isStarter(app)) unstar(app.id);
  if (app.shareId) {
    // Best-effort and not awaited: the share link should not outlive the app, but offline the
    // server never answers, and the delete mustn't wait for it. Loaded lazily (Firebase).
    const shareId = app.shareId;
    import('../share/share').then(({ unpublishApp }) => unpublishApp(shareId)).catch(() => undefined);
  }
}

/** Asks for confirmation, deletes, then calls `onDone`. */
export function confirmDeleteApp(app: SavedApp, onDone: () => void) {
  const name = `${app.spec.emoji} ${app.spec.name}`.trim();
  if (!canDelete(app)) {
    const msg = 'Ready-made apps can’t be deleted. Change one and it becomes yours, then you can delete or reset it.';
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert(app.spec.name, msg);
    return;
  }
  const reset = isChangedStarter(app);
  const title = reset ? `Reset ${app.spec.name}?` : `Delete ${app.spec.name}?`;
  const body = reset
    ? `Your changes to ${name}, and everything saved in it, are removed. It goes back to the original ready-made app.`
    : `${name} and everything saved in it (entries, chat, versions and reminders) will be removed from this device.`;
  const go = () => void removeEverything(app).then(onDone);
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${body}`)) go();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: reset ? 'Reset' : 'Delete', style: 'destructive', onPress: go },
  ]);
}

/** Asks once for several apps, deletes (or resets) them all, then calls `onDone`. */
export function confirmDeleteApps(apps: SavedApp[], onDone: () => void) {
  const targets = apps.filter(canDelete);
  if (!targets.length) return;
  if (targets.length === 1) return confirmDeleteApp(targets[0], onDone);
  const resets = targets.filter(isChangedStarter).length;
  const names = targets.map((a) => `${a.spec.emoji} ${a.spec.name}`.trim()).join(', ');
  const title = `Delete ${targets.length} apps?`;
  const body =
    `${names}, and everything saved in them (entries, chat, versions and reminders), will be removed from this device.` +
    (resets ? ` ${resets === 1 ? 'A changed ready-made app goes' : `${resets} changed ready-made apps go`} back to the original.` : '');
  // One after another: each delete rewrites the app list, so running them together loses some.
  const go = () =>
    void (async () => {
      for (const a of targets) await removeEverything(a).catch(() => undefined);
      onDone();
    })();
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${body}`)) go();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: go },
  ]);
}
