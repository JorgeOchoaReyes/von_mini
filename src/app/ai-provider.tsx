/**
 * Settings → AI provider: run von mini's cloud AI on the person's own key (OpenAI, Anthropic,
 * Google AI Studio, OpenRouter, or any OpenAI-compatible server), with a model for chat and one
 * for building apps, picked from the provider's own list. Gemini Nano stays on-device either way.
 */
import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { listModels, streamFrom } from '../ai/provider/clients';
import {
  activeProvider,
  keyEncrypted,
  PROVIDERS,
  providerInfo,
  providerKey,
  providerProblem,
  providerSettings,
  setActiveProvider,
  setProviderKey,
  setProviderSettings,
  useProviders,
  type ProviderId,
} from '../ai/provider/store';
import { Button, Card, Chip } from '../ui/components';
import { haptics } from '../ui/haptics';
import { MAX_WIDTH, radius, space, type, useTheme, type Theme } from '../ui/theme';

/** How many models a picker shows at once; typing narrows the rest. */
const SHOWN = 24;

export default function AIProviderScreen() {
  const theme = useTheme();
  const { saved } = useProviders();
  const id = saved.active;
  const info = providerInfo(id);
  const settings = providerSettings(id);
  const [models, setModels] = useState<Partial<Record<ProviderId, string[]>>>({});
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const baseUrl = (settings.baseUrl?.trim() || info.baseUrl).replace(/\/+$/, '');
  const problem = providerProblem(id);

  const pick = (next: ProviderId) => {
    haptics.tap();
    setMessage(null);
    setActiveProvider(next);
  };

  const load = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const list = await listModels(info, baseUrl, providerKey(id));
      setModels((m) => ({ ...m, [id]: list }));
      setMessage({ ok: true, text: list.length ? `${list.length} models found.` : 'The provider listed no chat models. Type a model name below.' });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setLoading(false);
    }
  };

  const test = async () => {
    const p = activeProvider();
    if (!p) return;
    setTesting(true);
    setMessage(null);
    try {
      const results: string[] = [];
      for (const [label, model] of [
        ['Chat', p.chatModel],
        ['Building', p.buildModel],
      ] as const) {
        let text = '';
        for await (const c of streamFrom(p, model, 'Reply with the single word: ready', { mode: 'only_in_cloud' })) text = c.text;
        results.push(`${label} (${model}): “${text.trim().slice(0, 40)}”`);
      }
      setMessage({ ok: true, text: `Working. ${results.join(' · ')}` });
      haptics.success();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : String(e) });
      haptics.error();
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'AI provider' }} />
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={[type.body, { color: theme.muted }]}>
          Choose who runs von mini’s cloud AI. With your own key, requests go straight from this device to that provider, are billed to
          you, and don’t count toward the daily allowance. Gemini Nano still answers on-device, offline and in private mode, and steps in if
          the provider fails.
        </Text>

        <Card theme={theme} style={{ gap: space(3) }}>
          <Text style={[type.overline, { color: theme.text }]}>PROVIDER</Text>
          <View style={styles.wrap}>
            {PROVIDERS.map((p) => (
              <Chip key={p.id} label={p.label} selected={p.id === id} onPress={() => pick(p.id)} theme={theme} />
            ))}
          </View>
          {info.blurb ? <Text style={[type.caption, { color: theme.muted }]}>{info.blurb}</Text> : null}
          {info.kind === 'firebase' ? (
            <Text style={[type.caption, { color: theme.muted }]}>
              The built-in Gemini, through Firebase AI Logic. Free up to the daily allowance; pick its models under Settings → Models.
            </Text>
          ) : (
            <Text style={[type.caption, { color: problem ? theme.danger : theme.success }]}>
              {problem ? `${problem} Until then, the built-in Gemini is used.` : `In use: ${info.label}.`}
            </Text>
          )}
        </Card>

        {info.kind !== 'firebase' && (
          <Card theme={theme} style={{ gap: space(3) }}>
            {info.ownServer && (
              <Field
                theme={theme}
                label="Server address"
                value={settings.baseUrl ?? ''}
                placeholder={info.baseUrl}
                onChange={(v) => setProviderSettings(id, { baseUrl: v })}
                hint={`Usually ends in /v1. From a phone, use your computer’s address on your Wi-Fi (like ${info.baseUrl.replace('localhost', '192.168.1.20')}), not localhost. Plain http:// addresses need the newest APK on Android.`}
              />
            )}
            <Field
              key={id}
              theme={theme}
              label={info.needsKey ? 'API key' : 'API key (if the server needs one)'}
              value={providerKey(id)}
              placeholder="Paste your key"
              secret
              onChange={(v) => void setProviderKey(id, v)}
              hint={`${info.keyHelp ? `${info.keyHelp}. ` : ''}${keyEncrypted() ? 'Stored encrypted on this device.' : 'Stored in this app’s own storage on this device.'} Only ever sent to ${info.label}.`}
            />
            <Button
              label={models[id] ? 'Reload models' : 'Load models'}
              icon="list-outline"
              variant="secondary"
              theme={theme}
              loading={loading}
              disabled={info.needsKey && !providerKey(id)}
              onPress={() => void load()}
            />
            <ModelPicker
              theme={theme}
              title="Chat and AI answers"
              note="The Chat tab, AI buttons inside apps, voice. A fast, cheap model is best."
              value={settings.chatModel}
              models={models[id]}
              onChange={(m) => setProviderSettings(id, { chatModel: m })}
            />
            <ModelPicker
              theme={theme}
              title="Building and changing apps and games"
              note="Designs apps and writes them as code. Pick a strong model with a large output limit."
              value={settings.buildModel}
              models={models[id]}
              onChange={(m) => setProviderSettings(id, { buildModel: m })}
            />
            <Button label="Test" icon="flash-outline" theme={theme} loading={testing} disabled={!!problem} onPress={() => void test()} />
          </Card>
        )}

        {message && (
          <Card theme={theme} style={{ gap: space(2) }}>
            <Text style={[type.caption, { color: message.ok ? theme.success : theme.danger }]} selectable>
              {message.text}
            </Text>
          </Card>
        )}

        <Text style={[type.caption, { color: theme.subtle }]}>
          AI pictures always use the built-in Gemini. Images you attach are sent to your provider only if its model can read them.
        </Text>
      </ScrollView>
    </>
  );
}

function Field({
  theme,
  label,
  value,
  placeholder,
  hint,
  secret,
  onChange,
}: {
  theme: Theme;
  label: string;
  value: string;
  placeholder?: string;
  hint?: string;
  secret?: boolean;
  onChange(v: string): void;
}) {
  return (
    <View style={{ gap: space(1) }}>
      <Text style={[type.overline, { color: theme.subtle }]}>{label.toUpperCase()}</Text>
      <TextInput
        defaultValue={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.subtle}
        secureTextEntry={secret}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={label}
        style={[styles.input, type.body, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
      />
      {hint ? <Text style={[type.caption, { color: theme.subtle }]}>{hint}</Text> : null}
    </View>
  );
}

/** Picks one of the provider's models, filtered by what's typed; a typed name can be used as is. */
function ModelPicker({
  theme,
  title,
  note,
  value,
  models,
  onChange,
}: {
  theme: Theme;
  title: string;
  note: string;
  value?: string;
  models?: string[];
  onChange(model: string): void;
}) {
  const [filter, setFilter] = useState('');
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (models ?? []).filter((m) => !q || m.toLowerCase().includes(q)).slice(0, SHOWN);
  }, [filter, models]);
  const typed = filter.trim();
  return (
    <View style={{ gap: space(2) }}>
      <Text style={[type.label, { color: theme.text }]}>{title}</Text>
      <Text style={[type.caption, { color: theme.muted }]}>{value ? `Using ${value}. ` : 'Not chosen yet. '}{note}</Text>
      <TextInput
        value={filter}
        onChangeText={setFilter}
        placeholder={models ? `Search ${models.length} models, or type a name` : 'Type a model name, or load the list above'}
        placeholderTextColor={theme.subtle}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={`${title}: model`}
        style={[styles.input, type.body, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
      />
      <View style={styles.wrap}>
        {shown.map((m) => (
          <Chip key={m} label={m} selected={m === value} onPress={() => onChange(m)} theme={theme} />
        ))}
        {typed && !shown.includes(typed) ? <Chip label={`Use “${typed}”`} icon="add" onPress={() => onChange(typed)} theme={theme} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), gap: space(4), width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingBottom: space(12) },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  input: { borderRadius: radius.md, paddingHorizontal: space(3), paddingVertical: space(2) },
});
