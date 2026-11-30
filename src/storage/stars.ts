/**
 * Starred apps: the ones someone wants first. Kept as a list of app ids on the device, apart from
 * the apps themselves, so a ready-made app or an Arcade game can be starred without becoming a
 * changed copy. Starred apps come first on Home and in the Arcade, with a star on their tile.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

const KEY = 'vm:starred';
let starred = new Set<string>();
let version = 0;
const listeners = new Set<() => void>();

function emit() {
  version++;
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(ids)) starred = new Set([...starred, ...ids.filter((x): x is string => typeof x === 'string')]);
    emit();
  })
  .catch(() => undefined);

function save() {
  void AsyncStorage.setItem(KEY, JSON.stringify([...starred])).catch(() => undefined);
}

export const isStarred = (id: string) => starred.has(id);

/** Stars an app, or takes its star off. Returns whether it is starred now. */
export function toggleStar(id: string): boolean {
  if (starred.has(id)) starred.delete(id);
  else starred.add(id);
  save();
  emit();
  return starred.has(id);
}

/** Forgets the star of an app that was deleted. */
export function unstar(id: string) {
  if (!starred.delete(id)) return;
  save();
  emit();
}

/** Starred apps first, otherwise in the order given. */
export const starredFirst = <T extends { id: string }>(apps: T[]) =>
  [...apps].sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)));

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Re-renders when stars change. */
export const useStars = () => useSyncExternalStore(subscribe, () => version, () => version);
