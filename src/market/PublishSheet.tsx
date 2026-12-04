/**
 * The ⋯ › Publish to Explore sheet: pick a name to publish under (once), a title and a line about
 * it, then publish. A published app can be updated with its latest version, opened on Explore or
 * unpublished. Needs a Google sign-in.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccount } from '../auth/account';
import { getApp, saveApp, type SavedApp } from '../storage/store';
import { Button, Icon, IconButton } from '../ui/components';
import { haptics } from '../ui/haptics';
import { radius, space, stroke, type, type Theme } from '../ui/theme';
import { cleanName, marketMessage, myPublishName, publish, setPublishName, unpublish, validName } from './market';
import { SignInCard } from './SignInCard';

export function PublishSheet({ visible, onClose, app, theme, onChanged }: { visible: boolean; onClose(): void; app: SavedApp; theme: Theme; onChanged(app: SavedApp): void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.bg,
            borderColor: theme.border,
            paddingBottom: insets.bottom + space(4),
          },
        ]}
      >
        {/* Mounted per opening, so the fields start from the app each time. */}
        {visible && <PublishForm onClose={onClose} app={app} theme={theme} onChanged={onChanged} />}
      </View>
    </Modal>
  );
}

function PublishForm({ onClose, app, theme, onChanged }: { onClose(): void; app: SavedApp; theme: Theme; onChanged(app: SavedApp): void }) {
  const account = useAccount();
  const [name, setName] = useState(() => cleanName(account.name ?? ''));
  const [savedName, setSavedName] = useState<string | null>(null);
  const [title, setTitle] = useState(app.spec.name);
  const [description, setDescription] = useState(app.spec.description ?? '');
  const [busy, setBusy] = useState<'publish' | 'unpublish' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // The name this account publishes under, if it picked one before.
  useEffect(() => {
    if (!account.signedIn) return;
    let alive = true;
    myPublishName()
      .then((n) => {
        if (!alive || !n) return;
        setSavedName(n);
        setName(n);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [account.signedIn]);

  const listed = !!app.listingId;

  const go = async () => {
    if (busy) return;
    if (!validName(name)) {
      setError('Pick a name to publish under: 2 to 24 letters, numbers or spaces.');
      return;
    }
    setBusy('publish');
    setError(null);
    try {
      const clean = cleanName(name);
      if (clean !== savedName) setSavedName(await setPublishName(clean));
      const latest = (await getApp(app.id)) ?? app;
      const id = await publish(latest, {
        title,
        description,
        authorName: clean,
      });
      const next = { ...latest, listingId: id };
      onChanged(next);
      haptics.success();
      setDone(listed ? 'Updated on Explore.' : 'Published! Anyone can find it on Explore now.');
    } catch (e) {
      haptics.error();
      setError(marketMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const takeDown = async () => {
    if (!app.listingId || busy) return;
    setBusy('unpublish');
    setError(null);
    try {
      await unpublish(app.listingId).catch((e: unknown) => {
        // Already gone (removed by an admin): just forget it here.
        if ((e as { code?: string })?.code !== 'not-found') throw e;
      });
      const next = { ...((await getApp(app.id)) ?? app), listingId: undefined };
      await saveApp(next);
      onChanged(next);
      haptics.success();
      setDone('Unpublished. It’s still in your apps.');
    } catch (e) {
      haptics.error();
      setError(marketMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const field = [
    type.body,
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.surfaceAlt,
      borderColor: theme.border,
    },
  ];

  return (
    <>
      <View style={styles.header}>
        <Text style={[type.headline, { color: theme.text, flex: 1 }]}>{listed ? 'On Explore' : 'Publish to Explore'}</Text>
        <IconButton icon="close" label="Close" theme={theme} onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={{ gap: space(3) }} keyboardShouldPersistTaps="handled">
        {!account.signedIn ? (
          <SignInCard theme={theme} why="Sign in with Google to publish" />
        ) : (
          <>
            <Text style={[type.caption, { color: theme.muted }]}>
              Everyone can find, play and copy it. Only the design
              {app.html ? ' and its code' : ''} go out: never your entries, chats or photos.
            </Text>
            <Text style={[type.label, { color: theme.text }]}>Your name on Explore</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={24}
              placeholder="A name or nickname"
              placeholderTextColor={theme.subtle}
              accessibilityLabel="Name to publish under"
              style={field}
            />
            <Text style={[type.label, { color: theme.text }]}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={60}
              placeholder={app.spec.name}
              placeholderTextColor={theme.subtle}
              accessibilityLabel="Title"
              style={field}
            />
            <Text style={[type.label, { color: theme.text }]}>About it</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              maxLength={300}
              multiline
              placeholder="What it does, how to play"
              placeholderTextColor={theme.subtle}
              accessibilityLabel="Description"
              style={[field, { minHeight: 72, textAlignVertical: 'top' }]}
            />
            <View style={styles.row}>
              <Icon name="shield-checkmark-outline" size={16} color={theme.success} />
              <Text style={[type.caption, { color: theme.muted, flex: 1 }]}>
                Publish only your own work, nothing hurtful or adult. People can report apps; reported apps are hidden until an admin looks.
              </Text>
            </View>
            {done && <Text style={[type.label, { color: theme.success }]}>{done}</Text>}
            {error && <Text style={[type.caption, { color: theme.danger }]}>{error}</Text>}
            <Button
              label={listed ? 'Update with this version' : 'Publish'}
              icon={listed ? 'cloud-upload-outline' : 'globe-outline'}
              theme={theme}
              loading={busy === 'publish'}
              disabled={!!busy}
              onPress={() => void go()}
            />
            {listed && (
              <>
                <Button
                  label="Open on Explore"
                  icon="compass-outline"
                  variant="secondary"
                  theme={theme}
                  onPress={() => {
                    onClose();
                    router.push({
                      pathname: '/explore/[id]',
                      params: { id: app.listingId! },
                    });
                  }}
                />
                <Button label="Unpublish" icon="eye-off-outline" variant="ghost" theme={theme} loading={busy === 'unpublish'} disabled={!!busy} onPress={() => void takeDown()} />
              </>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: stroke,
    padding: space(5),
    gap: space(3),
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  input: {
    borderWidth: stroke,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    paddingVertical: space(2),
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
});
