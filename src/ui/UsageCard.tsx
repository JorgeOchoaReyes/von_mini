/**
 * How much cloud AI is left today: a meter in Settings and a one-line note under the builder.
 * Only cloud requests count (see src/usage/cloudQuota.ts); Gemini Nano on the device is unlimited.
 */
import { Text, View } from 'react-native';

import { useAI } from '../ai/AIContext';
import { useAccount } from '../auth/account';
import { onDeviceOnly } from '../config';
import { resetPhrase, useCloudUsage } from '../usage/cloudQuota';
import { Card, Icon } from './components';
import { ProgressBar } from './motion';
import { space, type, type Theme } from './theme';

export function UsageCard({ theme }: { theme: Theme }) {
  const ai = useAI();
  const u = useCloudUsage();
  const account = useAccount();
  if (onDeviceOnly) return null;
  if (account.admin) {
    return (
      <Card theme={theme} style={{ gap: space(2) }}>
        <Text style={[type.headline, { color: theme.text }]}>Cloud AI today</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Icon name="shield-checkmark" size={18} color={theme.success} />
          <Text style={[type.label, { color: theme.text }]}>Admin · no limits</Text>
        </View>
        <Text style={[type.caption, { color: theme.muted }]}>Cloud requests and pictures aren’t counted for {account.email}.</Text>
      </Card>
    );
  }
  const left = Math.max(0, u.limit - u.used);
  const color = left === 0 ? theme.danger : left <= Math.ceil(u.limit * 0.2) ? theme.warning : theme.accent;
  const nano = ai.deviceStatus === 'available';

  return (
    <Card theme={theme} style={{ gap: space(3) }}>
      <Text style={[type.headline, { color: theme.text }]}>Cloud AI today</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space(2) }}>
        <Text style={[type.title, { color: theme.text }]}>{left}</Text>
        <Text style={[type.caption, { color: theme.muted, flex: 1 }]}>
          of {u.limit} requests left · {u.used} used
        </Text>
      </View>
      <ProgressBar progress={u.used / u.limit} color={color} track={theme.surfaceAlt} />
      <Text style={[type.caption, { color: theme.muted }]}>
        Starts over {resetPhrase(u.resetsAt)}. Building an app, a chat change, or writing a custom app uses one request each.
        {nano
          ? ' AI that runs on this device with Gemini Nano is free and doesn’t count, and when the cloud allowance runs out, building switches to Nano.'
          : ' This device has no Gemini Nano, so its AI features use the cloud allowance too.'}
      </Text>
    </Card>
  );
}

/** "12 cloud builds left today": shown under the builder once the allowance starts running low. */
export function UsageNote({ theme }: { theme: Theme }) {
  const ai = useAI();
  const u = useCloudUsage();
  const account = useAccount();
  if (onDeviceOnly || !ai.online || ai.privateMode || account.admin) return null;
  const left = Math.max(0, u.limit - u.used);
  if (left > Math.ceil(u.limit * 0.5)) return null;
  const nano = ai.deviceStatus === 'available';
  const text =
    left === 0
      ? nano
        ? `Cloud AI is used up for today, so apps are built on this device until ${resetPhrase(u.resetsAt).replace(/^at /, '')}.`
        : `You’ve used today’s cloud AI. It starts over ${resetPhrase(u.resetsAt)}.`
      : `${left} of ${u.limit} cloud AI requests left today.`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
      <Icon name="cloud-outline" size={15} color={left === 0 ? theme.danger : theme.subtle} />
      <Text style={[type.caption, { color: theme.muted, flex: 1 }]}>{text}</Text>
    </View>
  );
}
