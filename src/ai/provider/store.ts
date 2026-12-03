/**
 * Which AI runs von mini's cloud requests: the built-in Gemini (through Firebase AI Logic, counted
 * against the daily allowance) or a provider the person brings their own key for.
 *
 * The on-device model (Gemini Nano) is never replaced: private mode, offline use and on-device
 * answers work the same with any provider, and Nano is the fallback when the provider fails.
 *
 * Keys stay on this device. On a phone they're encrypted with expo-secure-store; on an APK built
 * before that module was added, and on the web, they're kept in the app's own storage instead
 * (`keyEncrypted()` says which, so the screen can tell the person). They're only ever sent to the
 * provider they belong to.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'google' | 'openrouter' | 'custom';
/** The API a provider speaks. */
export type ProviderKind = 'firebase' | 'openai' | 'anthropic';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  kind: ProviderKind;
  /** Where its API lives; editable for `custom`. */
  baseUrl: string;
  /** Where to get a key, shown on the settings screen. */
  keyHelp?: string;
  /** False for local servers that don't need one (Ollama, LM Studio). */
  needsKey: boolean;
  /** Supports OpenAI's `response_format: json_object`. */
  jsonMode?: boolean;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'gemini', label: 'von mini (Gemini)', kind: 'firebase', baseUrl: '', needsKey: false },
  { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', keyHelp: 'platform.openai.com → API keys', needsKey: true, jsonMode: true },
  { id: 'anthropic', label: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', keyHelp: 'console.anthropic.com → API keys', needsKey: true },
  {
    id: 'google',
    label: 'Google AI Studio',
    kind: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyHelp: 'aistudio.google.com → Get API key',
    needsKey: true,
    jsonMode: true,
  },
  { id: 'openrouter', label: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', keyHelp: 'openrouter.ai → Keys', needsKey: true },
  { id: 'custom', label: 'Other (OpenAI-compatible)', kind: 'openai', baseUrl: 'http://localhost:11434/v1', keyHelp: 'Ollama, LM Studio, Groq, Together… any server with /chat/completions', needsKey: false },
];

export const providerInfo = (id: ProviderId) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];

/** Per-provider settings (everything but the key). */
export interface ProviderSettings {
  baseUrl?: string;
  /** Chat tab, AI inside apps, voice. */
  chatModel?: string;
  /** Designing, building and changing apps and games (the code writer). */
  buildModel?: string;
}

interface Saved {
  active: ProviderId;
  settings: Partial<Record<ProviderId, ProviderSettings>>;
}

/** What a request needs to reach the active provider; null when it's the built-in Gemini. */
export interface ActiveProvider {
  info: ProviderInfo;
  baseUrl: string;
  key: string;
  chatModel: string;
  buildModel: string;
}

const CONFIG_KEY = 'vm:provider';
const keyName = (id: ProviderId) => `vm_provider_key_${id}`;

// Only load the encrypted store where its native half is in the APK, so an over-the-air update
// can't crash an older build.
const secureAvailable = Platform.OS !== 'web' && !!requireOptionalNativeModule('ExpoSecureStore');
const secureStore = () => import('expo-secure-store');

export const keyEncrypted = () => secureAvailable;

let saved: Saved = { active: 'gemini', settings: {} };
const keys: Partial<Record<ProviderId, string>> = {};
let snapshot = { saved, keys: { ...keys } };
const listeners = new Set<() => void>();

function publish() {
  snapshot = { saved, keys: { ...keys } };
  listeners.forEach((l) => l());
}

async function readKey(id: ProviderId): Promise<string> {
  try {
    if (secureAvailable) {
      const s = await secureStore();
      const v = await s.getItemAsync(keyName(id));
      if (v) return v;
      // Saved before the encrypted store was in the APK: move it there.
      const old = await AsyncStorage.getItem(keyName(id));
      if (old) {
        await s.setItemAsync(keyName(id), old);
        await AsyncStorage.removeItem(keyName(id));
      }
      return old ?? '';
    }
    return (await AsyncStorage.getItem(keyName(id))) ?? '';
  } catch {
    return '';
  }
}

export const providerReady: Promise<void> = (async () => {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    if (parsed && PROVIDERS.some((p) => p.id === parsed.active)) saved = { active: parsed.active as ProviderId, settings: parsed.settings ?? {} };
  } catch {
    // Unreadable: start from the built-in Gemini.
  }
  await Promise.all(PROVIDERS.filter((p) => p.kind !== 'firebase').map(async (p) => (keys[p.id] = await readKey(p.id))));
  publish();
})();

function persist() {
  void AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(saved)).catch(() => undefined);
  publish();
}

export function setActiveProvider(id: ProviderId) {
  saved = { ...saved, active: id };
  persist();
}

export function setProviderSettings(id: ProviderId, patch: ProviderSettings) {
  saved = { ...saved, settings: { ...saved.settings, [id]: { ...saved.settings[id], ...patch } } };
  persist();
}

export async function setProviderKey(id: ProviderId, key: string) {
  const k = key.trim();
  keys[id] = k;
  publish();
  if (secureAvailable) {
    const s = await secureStore();
    if (k) await s.setItemAsync(keyName(id), k);
    else await s.deleteItemAsync(keyName(id));
  } else if (k) await AsyncStorage.setItem(keyName(id), k);
  else await AsyncStorage.removeItem(keyName(id));
}

export const providerSettings = (id: ProviderId): ProviderSettings => snapshot.saved.settings[id] ?? {};
export const providerKey = (id: ProviderId) => snapshot.keys[id] ?? '';
export const activeProviderId = () => snapshot.saved.active;

/** What's missing before this provider can be used, or null when it's ready. */
export function providerProblem(id: ProviderId): string | null {
  const info = providerInfo(id);
  if (info.kind === 'firebase') return null;
  const s = providerSettings(id);
  if (info.needsKey && !providerKey(id)) return 'Add your API key.';
  if (id === 'custom' && !s.baseUrl?.trim()) return 'Add the server address.';
  if (!s.chatModel || !s.buildModel) return 'Pick a model for chat and one for building apps.';
  return null;
}

/**
 * The provider cloud requests go to, or null for the built-in Gemini. A provider that isn't fully
 * set up is never used: requests stay on the built-in Gemini until it is.
 */
export function activeProvider(): ActiveProvider | null {
  const id = activeProviderId();
  const info = providerInfo(id);
  if (info.kind === 'firebase' || providerProblem(id)) return null;
  const s = providerSettings(id);
  return {
    info,
    baseUrl: (s.baseUrl?.trim() || info.baseUrl).replace(/\/+$/, ''),
    key: providerKey(id),
    chatModel: s.chatModel!,
    buildModel: s.buildModel!,
  };
}

/** Re-renders when any provider choice, setting or key changes. */
export function useProviders() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
}
