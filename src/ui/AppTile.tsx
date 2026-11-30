/** One app in a gallery (Home shelves, Arcade): icon, name, description, and its badges. */
import { htmlUsesAI } from '../spec/offline';
import { memo } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { isWriting, useCustomJobsVersion } from '../chat/customJobs';
import { isStarred, useStars } from '../storage/stars';
import type { SavedApp } from '../storage/store';
import { Icon, SourceBadge } from './components';
import { haptics } from './haptics';
import { usePressScale } from './motion';
import { OfflineBadge } from './OfflineBadge';
import { ACCENT_COLORS, alpha, radius, space, stroke, type, useTheme } from './theme';

/** One app in the gallery. Memoized so typing in the prompt box never re-renders the grid. */
export const AppTile = memo(function AppTile({
  app,
  onOpen,
  onLongPress,
  selected,
  longPressHint = 'Long-press to delete',
}: {
  app: SavedApp;
  onOpen(id: string): void;
  /** Long-press: delete (or reset a changed ready-made app), or start selecting. */
  onLongPress(app: SavedApp): void;
  /** Set while the gallery is selecting apps: whether this one is selected. */
  selected?: boolean;
  longPressHint?: string;
}) {
  const theme = useTheme(app.spec.accent);
  const color = (ACCENT_COLORS[app.spec.accent] ?? ACCENT_COLORS.violet)[theme.scheme];
  const spring = usePressScale(0.965);
  // The agent is still building (or updating) it: say so on the tile.
  useCustomJobsVersion();
  const building = isWriting(app.id);
  useStars();
  const star = isStarred(app.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={selected === undefined ? `Open ${app.spec.name}` : app.spec.name}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={() => {
        haptics.tap();
        onOpen(app.id);
      }}
      onLongPress={() => {
        haptics.medium();
        onLongPress(app);
      }}
      accessibilityHint={selected === undefined ? longPressHint : 'Tap to select or unselect'}
      {...spring.handlers}
    >
      <Animated.View
        style={[
          styles.tile,
          spring.style,
          { backgroundColor: theme.surface, borderColor: selected ? theme.danger : theme.border, boxShadow: theme.shadow },
          selected === false && { opacity: 0.7 },
        ]}
      >
        {selected !== undefined && (
          <View
            style={[
              styles.check,
              { borderColor: theme.border, backgroundColor: selected ? theme.danger : theme.surface },
            ]}
          >
            {selected && <Icon name="checkmark" size={16} color="#FFFFFF" />}
          </View>
        )}
        <View style={[styles.tileIcon, { backgroundColor: alpha(color, theme.scheme === 'dark' ? 0.22 : 0.12) }]}>
          <Text style={styles.tileEmoji}>{app.spec.emoji}</Text>
        </View>
        <View style={{ gap: 3, flex: 1 }}>
          <View style={styles.nameRow}>
            {star && <Icon name="star" size={15} color={STAR} />}
            <Text style={[type.label, { color: theme.text, flexShrink: 1 }]} numberOfLines={1}>
              {app.spec.name}
            </Text>
          </View>
          <Text style={[type.caption, { color: theme.muted }]} numberOfLines={2}>
            {app.spec.description || app.request}
          </Text>
        </View>
        <View style={styles.badges}>
          {building ? (
            <View style={[styles.building, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={[type.caption, { color: theme.text, fontWeight: '700' }]}>Building…</Text>
            </View>
          ) : null}
          <SourceBadge source={app.builtWith} />
          <OfflineBadge spec={app.spec} html={htmlUsesAI(app.html)} />
        </View>
      </Animated.View>
    </Pressable>
  );
});


/** The star's gold, the same in light and dark. */
export const STAR = '#F5B700';

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 168,
    borderWidth: stroke,
    borderRadius: radius.lg,
    padding: space(4),
    gap: space(3),
  },
  tileIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  tileEmoji: { fontSize: 26 },
  building: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  check: {
    position: 'absolute',
    top: space(2),
    right: space(2),
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: stroke,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2), alignItems: 'center' },
});
