/**
 * First launch on a phone: what von mini is, and an optional Google sign-in. Skipping is fine:
 * everything works without an account except publishing to Explore, liking and reporting, which
 * ask for it when used. Shown once; Settings › Account signs in later.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { signInProblem, signInWithGoogle, useAccount } from '../auth/account';
import { useRemoteConfig } from '../remote/remoteConfig';
import { Button, Icon, type IconName } from './components';
import { haptics } from './haptics';
import { FadeUp, PopIn } from './motion';
import { MAX_WIDTH, space, type, useTheme } from './theme';

const KEY = 'vm:welcomed';

const POINTS: [IconName, string][] = [
  ['sparkles-outline', 'Describe an app, game or story and it’s ready in seconds.'],
  ['phone-portrait-outline', 'What you type in your apps stays on this phone.'],
  ['compass-outline', 'Explore what others made, and publish yours. Publishing, likes and reports need a sign-in.'],
];

export function Welcome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  useRemoteConfig(); // the sign-in client ID can arrive after launch
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    AsyncStorage.getItem(KEY)
      .then((v) => setShow(v !== '1'))
      .catch(() => undefined);
  }, []);

  const done = () => {
    setShow(false);
    void AsyncStorage.setItem(KEY, '1').catch(() => undefined);
  };

  // Already signed in (from an earlier install or Settings): nothing to ask, ever again.
  useEffect(() => {
    if (show && account.signedIn) void AsyncStorage.setItem(KEY, '1').catch(() => undefined);
  }, [show, account.signedIn]);

  if (!show || account.signedIn) return null;
  const problem = signInProblem();

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
      haptics.success();
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: theme.bg, paddingTop: insets.top + space(8), paddingBottom: insets.bottom + space(6) }]}>
      <View style={styles.body}>
        <PopIn>
          <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityIgnoresInvertColors />
        </PopIn>
        <FadeUp delay={60}>
          <Text style={[type.display, { color: theme.text, textAlign: 'center' }]}>Welcome to von mini</Text>
        </FadeUp>
        <FadeUp delay={120} style={{ gap: space(3), alignSelf: 'stretch' }}>
          {POINTS.map(([icon, text]) => (
            <View key={icon} style={styles.point}>
              <Icon name={icon} size={20} color={theme.accent} />
              <Text style={[type.body, { color: theme.text, flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </FadeUp>
      </View>
      <FadeUp delay={180} style={styles.buttons}>
        {problem ? null : <Button label="Sign in with Google" icon="logo-google" theme={theme} loading={busy} onPress={() => void signIn()} />}
        {error && <Text style={[type.caption, { color: theme.danger, textAlign: 'center' }]}>{error}</Text>}
        <Button label={problem ? 'Get started' : 'Skip for now'} variant={problem ? 'primary' : 'ghost'} theme={theme} disabled={busy} onPress={done} />
        <Text style={[type.caption, { color: theme.subtle, textAlign: 'center' }]}>
          {problem ? problem : 'You can sign in any time in Settings.'}
        </Text>
      </FadeUp>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 100, paddingHorizontal: space(6), justifyContent: 'space-between' },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space(6), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
  logo: { width: 88, height: 88, borderRadius: 20 },
  point: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  buttons: { gap: space(2), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
});
