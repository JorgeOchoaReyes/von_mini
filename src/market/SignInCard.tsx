/** Asks for a Google sign-in where an action needs one (publishing, likes, reports). */
import { useState } from 'react';
import { Text, View } from 'react-native';

import { signInProblem, signInWithGoogle } from '../auth/account';
import { useRemoteConfig } from '../remote/remoteConfig';
import { Button, Card, Icon } from '../ui/components';
import { haptics } from '../ui/haptics';
import { space, type, type Theme } from '../ui/theme';

export function SignInCard({ theme, why, onSignedIn }: { theme: Theme; why: string; onSignedIn?(): void }) {
  useRemoteConfig(); // the web client ID can arrive after launch
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = signInProblem();
  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
      haptics.success();
      onSignedIn?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card theme={theme} tinted style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Icon name="person-circle-outline" size={20} color={theme.accent} />
        <Text style={[type.label, { color: theme.text, flex: 1 }]}>{why}</Text>
      </View>
      <Text style={[type.caption, { color: theme.muted }]}>
        Browsing and playing need no account. Signing in keeps Explore friendly: everything published has someone behind it.
      </Text>
      {problem ? (
        <Text style={[type.caption, { color: theme.muted }]}>{problem}</Text>
      ) : (
        <Button label="Sign in with Google" icon="logo-google" theme={theme} loading={busy} onPress={() => void signIn()} />
      )}
      {error && <Text style={[type.caption, { color: theme.danger }]}>{error}</Text>}
    </Card>
  );
}
