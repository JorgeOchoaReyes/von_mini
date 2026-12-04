/**
 * Settings → Account: optional Google sign-in, and the admin badge. Hidden on the web, where the
 * app isn't sold.
 */
import { useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';

import { signInProblem, signInWithGoogle, signOutAccount, useAccount } from '../auth/account';
import { useRemoteConfig } from '../remote/remoteConfig';
import { Button, Card, Icon } from './components';
import { space, type, type Theme } from './theme';

export function AccountCard({ theme }: { theme: Theme }) {
  const account = useAccount();
  useRemoteConfig(); // the web client ID can arrive after launch
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (Platform.OS === 'web') return null;
  const problem = signInProblem();

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card theme={theme} style={{ gap: space(3) }}>
      <Text style={[type.headline, { color: theme.text }]}>Account</Text>
      {account.signedIn ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            {account.photo ? (
              <Image source={{ uri: account.photo }} style={{ width: 40, height: 40, borderRadius: 20 }} accessibilityIgnoresInvertColors />
            ) : (
              <Icon name="person-circle-outline" size={40} color={theme.muted} />
            )}
            <View style={{ flex: 1 }}>
              {account.name ? <Text style={[type.label, { color: theme.text }]}>{account.name}</Text> : null}
              <Text style={[type.caption, { color: theme.muted }]}>{account.email}</Text>
            </View>
          </View>
          {account.admin && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
              <Icon name="shield-checkmark" size={18} color={theme.success} />
              <Text style={[type.label, { color: theme.text }]}>Admin · no limits</Text>
            </View>
          )}
          <Button label="Sign out" icon="log-out-outline" variant="secondary" theme={theme} loading={busy} onPress={() => void run(signOutAccount)} />
        </>
      ) : (
        <>
          <Text style={[type.caption, { color: theme.muted }]}>
            Optional. Everything works without an account. Signing in keeps paid plans and admin access with you on any phone, and is needed to subscribe.
          </Text>
          {problem ? (
            <Text style={[type.caption, { color: theme.muted }]}>{problem}</Text>
          ) : (
            <Button label="Sign in with Google" icon="logo-google" theme={theme} loading={busy} onPress={() => void run(signInWithGoogle)} />
          )}
        </>
      )}
      {error && <Text style={[type.caption, { color: theme.danger }]}>{error}</Text>}
    </Card>
  );
}
