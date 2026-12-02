/** Shared bits for photos and pictures in chats: the attach button, the tray of attached photos, an image in a bubble. */
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon, IconButton } from '../ui/components';
import { radius, space, stroke, type Theme } from '../ui/theme';
import { pickPhoto, type Photo } from './photos';

/** Asks camera or library (straight to the library on the web), then takes or picks a photo. */
export function askPhoto(): Promise<Photo | null> {
  if (Platform.OS === 'web') return pickPhoto('library');
  return new Promise((resolve, reject) => {
    const go = (source: 'camera' | 'library') => pickPhoto(source).then(resolve, reject);
    Alert.alert('Add a photo', 'Gemini looks at it with your message.', [
      { text: 'Take photo', onPress: () => go('camera') },
      { text: 'Choose from photos', onPress: () => go('library') },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}

/** The camera button next to a chat box. */
export function AttachButton({ theme, onPhoto, onError, disabled }: { theme: Theme; onPhoto(p: Photo): void; onError(message: string): void; disabled?: boolean }) {
  return (
    <IconButton
      icon="camera-outline"
      label="Add a photo"
      theme={theme}
      onPress={() => {
        if (disabled) return;
        askPhoto()
          .then((p) => p && onPhoto(p))
          .catch((e: unknown) => onError(e instanceof Error ? e.message : String(e)));
      }}
    />
  );
}

/** Photos attached to the next message, each with a remove button. */
export function PhotoTray({ photos, onRemove, theme }: { photos: Photo[]; onRemove(i: number): void; theme: Theme }) {
  if (!photos.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray}>
      {photos.map((p, i) => (
        <View key={p.uri} style={[styles.thumb, { borderColor: theme.border }]}>
          <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Attached photo" />
          <Pressable
            onPress={() => onRemove(i)}
            accessibilityRole="button"
            accessibilityLabel="Remove photo"
            hitSlop={8}
            style={[styles.remove, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Icon name="close" size={12} color={theme.text} />
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

/** A photo or picture inside a chat bubble. */
export function BubbleImage({ uri, theme, size = 220 }: { uri: string; theme: Theme; size?: number }) {
  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: radius.md, borderWidth: stroke, borderColor: theme.border, backgroundColor: theme.surfaceAlt }}
      resizeMode="cover"
      accessibilityLabel="Picture"
    />
  );
}

const styles = StyleSheet.create({
  tray: { gap: space(2), paddingHorizontal: space(3), paddingTop: space(2) },
  thumb: { width: 64, height: 64, borderRadius: radius.md, borderWidth: stroke, overflow: 'hidden' },
  remove: { position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
