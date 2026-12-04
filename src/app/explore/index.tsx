/**
 * Explore: apps, games and stories people published. Newest or most liked, filtered by kind.
 * Admins also get "Review": listings hidden by reports or by an admin.
 */
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '../../auth/account';
import { firebaseConfigured } from '../../firebase/app';
import { listListings, marketMessage, type Listing, type Sort } from '../../market/market';
import type { Kind } from '../../ai/kind';
import { Chip, EmptyState, Icon, Segmented } from '../../ui/components';
import { haptics } from '../../ui/haptics';
import { FadeUp } from '../../ui/motion';
import { MAX_WIDTH, radius, space, stroke, type, useTheme, type Theme } from '../../ui/theme';

type View_ = Sort | 'review';
const KINDS: { value: Kind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'game', label: 'Games' },
  { value: 'story', label: 'Stories' },
  { value: 'app', label: 'Apps' },
];
const KIND_ICON = { game: 'game-controller-outline', story: 'book-outline', app: 'apps-outline' } as const;

export default function Explore() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const account = useAccount();
  const [view, setView] = useState<View_>('popular');
  const [kind, setKind] = useState<Kind | 'all'>(KINDS.some((k) => k.value === params.kind) ? (params.kind as Kind) : 'all');
  const [items, setItems] = useState<Listing[] | null>(null);
  const [error, setError] = useState<string | null>(firebaseConfigured ? null : 'Explore needs a Firebase project in this build.');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (which: View_, pull = false) => {
      if (!firebaseConfigured) return;
      if (pull) setRefreshing(true);
      setError(null);
      try {
        const list = which === 'review' ? await listListings('new', 'hidden') : await listListings(which);
        setItems(list);
      } catch (e) {
        setError(marketMessage(e));
      } finally {
        setRefreshing(false);
      }
    },
    [],
  );
  // Reload on focus, so likes and removals made on a listing show when coming back.
  useFocusEffect(
    useCallback(() => {
      void load(view);
    }, [load, view]),
  );

  const switchView = (v: View_) => {
    setView(v);
    setItems(null);
  };
  const shown = (items ?? []).filter((l) => kind === 'all' || l.kind === kind);

  return (
    <>
      <Stack.Screen options={{ title: 'Explore' }} />
      <ScrollView
        style={{ backgroundColor: theme.bg }}
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(view, true)} tintColor={theme.accent} />}
      >
        <Text style={[type.caption, { color: theme.muted }]}>
          Apps, games and stories people made with von mini. Play any of them, or add a copy to make it yours.
        </Text>
        <Segmented
          theme={theme}
          value={view}
          onChange={switchView}
          options={[
            { value: 'popular', label: 'Popular', icon: 'heart-outline' },
            { value: 'new', label: 'New', icon: 'sparkles-outline' },
            ...(account.admin ? [{ value: 'review' as const, label: 'Review', icon: 'shield-outline' as const }] : []),
          ]}
        />
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <Chip key={k.value} label={k.label} selected={kind === k.value} theme={theme} onPress={() => setKind(k.value)} />
          ))}
        </View>
        {error ? (
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load Explore" body={error} theme={theme} />
        ) : items === null ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.accent} />
          </View>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={view === 'review' ? 'shield-checkmark-outline' : 'compass-outline'}
            title={view === 'review' ? 'Nothing to review' : 'Nothing here yet'}
            body={view === 'review' ? 'Listings hidden by reports show up here.' : 'Publish one of your apps from its ⋯ menu to be the first.'}
            theme={theme}
          />
        ) : (
          shown.map((l, i) => (
            <FadeUp key={l.id} delay={Math.min(i * 30, 240)}>
              <ListingRow listing={l} theme={theme} review={view === 'review'} />
            </FadeUp>
          ))
        )}
      </ScrollView>
    </>
  );
}

function ListingRow({ listing: l, theme, review }: { listing: Listing; theme: Theme; review: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${l.title} by ${l.authorName}, ${l.likes} likes`}
      onPress={() => {
        haptics.tap();
        router.push({ pathname: '/explore/[id]', params: { id: l.id } });
      }}
      style={({ pressed }) => [styles.row, { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: theme.accentSoft }]}>
        <Text style={styles.emoji}>{l.emoji}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.label, { color: theme.text }]} numberOfLines={1}>
          {l.title}
        </Text>
        {l.description ? (
          <Text style={[type.caption, { color: theme.muted }]} numberOfLines={2}>
            {l.description}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Icon name={KIND_ICON[l.kind]} size={12} color={theme.subtle} />
          <Text style={[type.caption, { color: theme.subtle, flex: 1 }]} numberOfLines={1}>
            by {l.authorName}
          </Text>
          {review ? (
            <>
              <Icon name="flag-outline" size={12} color={theme.danger} />
              <Text style={[type.caption, { color: theme.danger }]}>{l.reports}</Text>
            </>
          ) : (
            <>
              <Icon name="heart" size={12} color={theme.danger} />
              <Text style={[type.caption, { color: theme.subtle }]}>{l.likes}</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), paddingBottom: space(12), gap: space(3), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
  loading: { paddingVertical: space(12), alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.lg, borderWidth: stroke },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 28 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space(1), marginTop: 2 },
});
