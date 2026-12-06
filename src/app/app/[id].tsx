/**
 * The builder: your app on one side, the ways to change it on the other.
 *
 * Wide screens show chat and preview side by side; phones stack them as tabs. Three edit paths
 * share one pipeline, and every one of them lands in the version history:
 *
 *   1. tap a block in the preview -> edit that block's properties directly (no model, instant);
 *   2. tap a quick-edit chip     -> a pure function over the spec (no model, instant);
 *   3. describe a change in words -> the model rewrites the spec, streaming as it goes.
 *
 * Paths 1 and 2 work with no network and no Gemini Nano at all, because an app here is a small
 * JSON document rather than generated code.
 */
import { ReminderBlock } from '../../alerts/ReminderBlock';
import { htmlUsesAI } from '../../spec/offline';
import { cancelOrphanReminders } from '../../alerts/notifications';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAI } from '../../ai/AIContext';
import { APP_AI_MODES, AppAiModeProvider, type AppAiMode } from '../../ai/appMode';
import { appModeProblem } from '../../ai/hybrid';
import { useRemoteConfig } from '../../remote/remoteConfig';
import { ShareSheet } from '../../share/ShareSheet';
import { PublishSheet } from '../../market/PublishSheet';
import { OfflineBadge } from '../../ui/OfflineBadge';
import { ChangeSummary, ChatPanel } from '../../chat/ChatPanel';
import { HistoryPanel } from '../../chat/HistoryPanel';
import { isBusy, notifyAppsChanged, registerFlusher, useChatVersion } from '../../chat/chatJobs';
import { canStopCustom, customProgress, customStartedAt, customState, htmlSteps, stopCustom, useCustomJobsVersion, writeCustom, type CustomState } from '../../chat/customJobs';
import { HtmlRunner } from '../../runtime/HtmlRunner';
import { SpecEditor } from '../../runtime/SpecEditor';
import { SpecRenderer } from '../../runtime/SpecRenderer';
import { describeChanges } from '../../spec/diff';
import { findIndex } from '../../spec/edit';
import type { AppDesign, AppOrientation, AppSpec } from '../../spec/types';
import { withLatestChange } from '../../ai/brief';
import { getApp, pushVersion, saveApp, showsCode, type SavedApp, type Version } from '../../storage/store';
import { Button, Card, Chip, Icon, IconButton, ModePill, Segmented, SourceBadge, StepList, type IconName } from '../../ui/components';
import { inArcade } from '../../ui/arcade';
import { canDelete, confirmDeleteApp, isChangedStarter, isStarter } from '../../ui/deleteApp';
import { haptics } from '../../ui/haptics';
import { STAR } from '../../ui/AppTile';
import { isStarred, toggleStar, useStars } from '../../storage/stars';
import { useKeyboardInset } from '../../ui/useKeyboardInset';
import { FadeUp } from '../../ui/motion';
import { MAX_WIDTH, MAX_WIDTH_WIDE, WIDE, radius, space, stroke, type, useTheme, type Theme } from '../../ui/theme';

type Tab = 'preview' | 'chat' | 'history';

/** Back, or Home when this screen was opened straight from a link with nothing under it. */
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** How long to wait after the last keystroke in the inspector before writing a version. */
const COMMIT_MS = 700;

export default function AppScreen() {
  const { ref: keyboardRef, inset: keyboardInset } = useKeyboardInset();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ai = useAI();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const chatVersion = useChatVersion();
  const customVersion = useCustomJobsVersion();

  const [app, setApp] = useState<SavedApp | null | undefined>(undefined);
  useStars();
  const starred = app ? isStarred(app.id) : false;
  const [tab, setTab] = useState<Tab>('preview');
  // The person chose the simple (blocks) version while the full one can't be built.
  const [useSimple, setUseSimple] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [editingApp, setEditingApp] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  // The same actions from the header's ⋯, as a sheet (apps written as code have no footer).
  const [menuOpen, setMenuOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const closeMenus = () => {
    setActionsOpen(false);
    setMenuOpen(false);
  };
  const [sharing, setSharing] = useState(false);
  const rc = useRemoteConfig();
  const [lastChange, setLastChange] = useState<{ changes: string[]; prev: AppSpec } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const appRef = useRef<SavedApp | null>(null);
  const dirty = useRef<{ spec: AppSpec; changes: string[]; prev: AppSpec; origin: Version['origin'] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    appRef.current = app ?? null;
  }, [app]);

  /**
   * Writes the pending inspector changes and records one version for the whole burst of
   * keystrokes, so typing a new label does not create fifteen versions.
   */
  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const d = dirty.current;
    const current = appRef.current;
    if (!d || !current) return;
    dirty.current = null;
    await saveApp({ ...current, spec: d.spec });
    await pushVersion(current.id, d.spec, d.changes, d.origin, current.builtWith, d.prev);
    notifyAppsChanged();
  }, []);

  // Reload whenever a chat job (possibly started earlier) updates this app.
  useEffect(() => {
    let alive = true;
    // Mid-edit changes win: they are newer than anything in storage.
    if (dirty.current) return;
    getApp(id).then((a) => {
      if (!alive) return;
      const before = appRef.current;
      // A chat edit lands in storage behind our back; surface the same "what changed" summary the
      // direct edits get, computed locally from the two specs so it is always accurate.
      if (a && before && before.id === a.id && JSON.stringify(before.spec) !== JSON.stringify(a.spec)) {
        const changes = describeChanges(before.spec, a.spec);
        if (changes.length) setLastChange({ changes, prev: before.spec });
      }
      setApp(a ?? null);
    });
    return () => {
      alive = false;
    };
  }, [id, chatVersion, customVersion]);

  // A custom version (a game or interaction the blocks can't do) is written by itself when the
  // design asks for one, and shown as soon as it's ready. Apps that have one open on it.
  const custom: CustomState = app ? customState(app, ai) : { kind: 'none' };
  const customKind = custom.kind;
  const appId = app?.id;
  useEffect(() => {
    if (appId && customKind === 'pending') void writeCustom(appId, ai);
  }, [appId, customKind, ai]);

  // A reminder block that's gone (removed, or undone by a chat edit or restore) stops reminding.
  const reminderIds = app?.spec.components.filter((c) => c.type === 'reminder' && c.id).map((c) => c.id!).join('|');
  useEffect(() => {
    if (reminderIds === undefined) return;
    void cancelOrphanReminders(id, reminderIds ? reminderIds.split('|') : []).catch(() => undefined);
  }, [id, reminderIds]);

  // Leaving the screen must not lose the last keystroke.
  useEffect(() => () => void flush(), [flush]);

  // A chat job saves pending edits first, so it never works from (and overwrites with) a stale spec.
  useEffect(() => registerFlusher(id, flush), [id, flush]);

  /** The single funnel every edit goes through. */
  const edit = useCallback(
    (next: AppSpec, change: string, origin: Version['origin'] = 'manual') => {
      const prev = appRef.current?.spec;
      if (!prev) return;
      // While a chat change is in flight, a direct edit would be overwritten when it lands (or
      // would overwrite it), so hold direct edits until the chat finishes.
      if (appRef.current && isBusy(appRef.current.id)) {
        setError('Wait for the chat to finish its change, then edit again.');
        return;
      }
      setError(null);
      setApp((a) => (a ? { ...a, spec: next } : a));
      appRef.current = appRef.current ? { ...appRef.current, spec: next } : null;
      const pending = dirty.current;
      const burst = {
        spec: next,
        changes: pending ? [...pending.changes, change] : [change],
        prev: pending ? pending.prev : prev,
        origin: pending ? pending.origin : origin,
      };
      dirty.current = burst;
      setLastChange({ changes: burst.changes, prev: burst.prev });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), COMMIT_MS);
    },
    [flush],
  );

  const undoLast = useCallback(() => {
    if (!lastChange) return;
    haptics.tap();
    const prev = lastChange.prev;
    setLastChange(null);
    edit(prev, 'Undid the last change.', 'restore');
    setLastChange(null);
  }, [edit, lastChange]);

  /** A restore already saved and recorded its own version, so this only syncs the screen. */
  const onRestored = useCallback((spec: AppSpec) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    dirty.current = null;
    setLastChange(null);
    setApp((a) => (a ? { ...a, spec } : a));
    // A restore can bring code back or shelve it: reload the whole app.
    void getApp(id).then((a) => a && setApp(a));
    notifyAppsChanged();
  }, [id]);

  /**
   * "Make it custom" / "Rewrite": gives the design a brief (or keeps its own) and writes the
   * custom version in the background, like any other code app. It opens when ready.
   */
  const makeCustom = async () => {
    if (!app) return;
    closeMenus();
    setError(null);
    await flush();
    const current = (await getApp(app.id)) ?? app;
    const brief =
      current.spec.code ??
      `A richer custom version of “${current.spec.name}”: keep its purpose, fields and features, with a more polished, interactive design.`;
    const next: SavedApp = { ...current, spec: { ...current.spec, code: brief }, htmlFor: undefined };
    await saveApp(next);
    if (!current.spec.code) await pushVersion(next.id, next.spec, ['Asked for a custom version in code.'], 'manual', next.builtWith, current.spec);
    setApp(next);
    void writeCustom(next.id, ai);
  };

  /**
   * Changes how a code app looks or is held. The setting applies at once (the phone turns now), and
   * the code is updated to fit it in the background, like a chat change: the app stays usable.
   */
  const changeLook = async (patch: Pick<AppSpec, 'design'> | Pick<AppSpec, 'orientation'>, ask: string, note: string) => {
    if (!appRef.current?.spec.code) return;
    setError(null);
    await flush();
    const current = (await getApp(appRef.current.id)) ?? appRef.current;
    if (!current.spec.code) return;
    const spec: AppSpec = { ...current.spec, ...patch, code: canCustom ? withLatestChange(current.spec.code, ask) : current.spec.code };
    const next: SavedApp = { ...current, spec };
    await saveApp(next);
    await pushVersion(next.id, spec, [note], 'manual', next.builtWith, current.spec);
    setApp(next);
    appRef.current = next;
    if (canCustom) void writeCustom(next.id, ai);
  };

  /** Opens the QR / link sheet, after saving pending inspector edits so it shares the latest design. */
  const shareApp = async () => {
    if (!appRef.current) return;
    await flush();
    const current = (await getApp(appRef.current.id)) ?? appRef.current;
    setApp(current);
    setSharing(true);
  };

  /** Saves this app's AI location without touching its design or version history. */
  const setAppMode = async (mode: AppAiMode) => {
    const current = appRef.current;
    if (!current || (current.aiMode ?? 'auto') === mode) return;
    const latest = (await getApp(current.id)) ?? current;
    const next = { ...latest, aiMode: mode };
    await saveApp(next);
    setApp((a) => (a ? { ...a, aiMode: mode } : a));
    appRef.current = appRef.current ? { ...appRef.current, aiMode: mode } : null;
  };

  /** Adds the app to the Arcade tab, or takes it off. */
  const toggleArcade = async () => {
    const current = appRef.current;
    if (!current) return;
    const arcade = !inArcade(current);
    const latest = (await getApp(current.id)) ?? current;
    await saveApp({ ...latest, arcade });
    setApp((a) => (a ? { ...a, arcade } : a));
    appRef.current = appRef.current ? { ...appRef.current, arcade } : null;
  };

  const remove = () => {
    if (!app) return;
    closeMenus();
    confirmDeleteApp(app, goBack);
  };

  const editorIndex = useMemo(() => {
    if (editingApp) return -1;
    if (!selected || !app) return null;
    const i = findIndex(app.spec, selected);
    return i >= 0 ? i : null;
  }, [editingApp, selected, app]);

  const canCustom = ai.online && !ai.privateMode && !ai.locked;
  const openApp = app && app !== undefined ? app : null;
  const appTheme = useTheme(openApp?.spec.accent);

  if (app === undefined) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  if (app === null) {
    return (
      <View style={[styles.missing, { backgroundColor: theme.bg }]}>
        <Text style={[type.body, { color: theme.text }]}>This app no longer exists.</Text>
        <Button label="Back home" theme={theme} onPress={() => router.replace('/')} />
      </View>
    );
  }

  const chatBusy = isBusy(app.id);

  const appMode: AppAiMode = app.aiMode ?? 'auto';
  const modeProblem = appModeProblem({ ...ai, appMode });
  const modeNote =
    modeProblem ??
    (ai.privateMode || ai.locked
      ? 'Private mode is on, so this app’s AI runs on this device.'
      : appMode === 'device'
        ? 'This app’s AI runs on this device with Gemini Nano: private and offline.'
        : appMode === 'cloud'
          ? 'This app’s AI runs on Gemini in the cloud: a bigger model, needs a connection.'
          : ai.deviceStatus === 'available'
            ? 'Auto: on this device with Gemini Nano, the cloud only if it can’t.'
            : 'Auto: this device has no Gemini Nano, so the cloud.');

  // The app's actions: under a block app, and from the ⋯ in the header for every app.
  const actionsCard = (
          <Card theme={appTheme} style={{ gap: space(3) }}>
            <ActionRow
              icon={starred ? 'star' : 'star-outline'}
              title={starred ? 'Unstar this app' : 'Star this app'}
              body={starred ? 'It stays at the top of My apps until you unstar it.' : 'Keeps it at the top of My apps.'}
              onPress={() => {
                closeMenus();
                toggleStar(app.id);
              }}
              theme={appTheme}
              color={starred ? STAR : undefined}
            />
            <ActionRow
              icon="time-outline"
              title="Version history"
              body="Every change, in plain words. Restore any earlier version."
              onPress={() => {
                closeMenus();
                setTab('history');
              }}
              theme={appTheme}
            />
            <ActionRow
              icon="color-wand-outline"
              title={app.html ? 'Rewrite the custom version' : 'Write it as code'}
              body={
                canCustom
                  ? 'Gemini writes it as a custom app in code, in the background. Its AI still runs on-device.'
                  : ai.locked
                    ? 'Needs the cloud; this build is on-device only.'
                    : 'Needs the cloud. Go online and turn off private mode.'
              }
              onPress={() => {
                closeMenus();
                void makeCustom();
              }}
              theme={appTheme}
              disabled={!canCustom}
              loading={custom.kind === 'writing'}
            />
            {app.spec.code ? (
              <View style={{ gap: space(2) }}>
                <Text style={[type.label, { color: appTheme.text }]}>Screen</Text>
                <Segmented<AppOrientation>
                  theme={appTheme}
                  value={app.spec.orientation ?? 'portrait'}
                  onChange={(o) => {
                    if (o === (app.spec.orientation ?? 'portrait')) return;
                    void changeLook({ orientation: o }, ORIENTATION_ASKS[o], `Set the screen to ${ORIENTATION_LABELS[o].toLowerCase()}.`);
                  }}
                  options={(['portrait', 'landscape', 'auto'] as const).map((o) => ({
                    value: o,
                    label: ORIENTATION_LABELS[o],
                    icon: o === 'portrait' ? 'phone-portrait-outline' : o === 'landscape' ? 'phone-landscape-outline' : 'sync-outline',
                  }))}
                />
                <Text style={[type.label, { color: appTheme.text, marginTop: space(1) }]}>Look</Text>
                <Segmented<AppDesign>
                  theme={appTheme}
                  value={app.spec.design ?? 'vonmini'}
                  onChange={(d) => {
                    if (d === (app.spec.design ?? 'vonmini')) return;
                    // A new look is a rewrite of the code, which only the cloud can do.
                    if (!canCustom) return setError('Changing the look rewrites the app, so it needs the cloud. Go online and turn off private mode.');
                    void changeLook({ design: d }, DESIGN_ASKS[d], d === 'own' ? 'Gave the app a design of its own.' : 'Restyled the app in von mini’s style.');
                  }}
                  options={[
                    { value: 'own', label: 'Its own', icon: 'brush-outline' },
                    { value: 'vonmini', label: 'von mini style', icon: 'chatbubble-ellipses-outline' },
                  ]}
                />
                <Text style={[type.caption, { color: appTheme.subtle }]}>
                  {canCustom ? 'The app updates its layout to fit, in the background.' : 'Applies now; the layout is updated to fit once you’re online.'}
                </Text>
              </View>
            ) : null}
            {rc.bool('sharing') && (
              <ActionRow
                icon="qr-code-outline"
                title="Share with a QR code or link"
                body="Sends the design only, never your entries. Works offline: the code carries the whole app."
                onPress={() => {
                  closeMenus();
                  void shareApp();
                }}
                theme={appTheme}
              />
            )}
            {rc.bool('explore') && !isStarter(app) && (
              <ActionRow
                icon={app.listingId ? 'globe' : 'globe-outline'}
                title={app.listingId ? 'On Explore' : 'Publish to Explore'}
                body={
                  app.listingId
                    ? 'Update it with this version, open it on Explore, or unpublish it.'
                    : 'Anyone can find, play and copy it. Shares the design and code, never your entries.'
                }
                onPress={() => {
                  closeMenus();
                  void flush().then(() => setPublishing(true));
                }}
                theme={appTheme}
              />
            )}
            {app.html ? (
              <ActionRow
                icon="code-slash-outline"
                title="Share the app's code"
                body="Sends the app's HTML as text, for example to get help when something doesn't look right. No entries or photos."
                onPress={() => {
                  closeMenus();
                  void Share.share({ title: `${app.spec.name}.html`, message: app.html ?? '' }).catch(() => undefined);
                }}
                theme={appTheme}
              />
            ) : null}
            {!isStarter(app) && (
              <ActionRow
                icon="game-controller-outline"
                title={inArcade(app) ? 'Remove from Arcade' : 'Show in Arcade'}
                body={inArcade(app) ? 'It stays in My apps.' : 'Adds it to Your games in the Arcade tab, as well as My apps.'}
                onPress={() => {
                  closeMenus();
                  void toggleArcade();
                }}
                theme={appTheme}
              />
            )}
            {canDelete(app) && (
              <ActionRow
                icon={isChangedStarter(app) ? 'refresh' : 'trash-outline'}
                title={isChangedStarter(app) ? 'Reset to the original' : 'Delete this app'}
                onPress={remove}
                theme={appTheme}
                danger
              />
            )}
            {error && <Text style={[type.caption, { color: appTheme.danger }]}>{error}</Text>}
          </Card>
  );

  const preview = (
    <View style={{ flex: 1, backgroundColor: appTheme.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.previewPage, wide && { maxWidth: MAX_WIDTH_WIDE }]}
        keyboardShouldPersistTaps="handled"
        // Selecting a block docks the inspector below; keep the preview from jumping.
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      >
        {lastChange && (
          <ChangeSummary
            changes={lastChange.changes}
            theme={appTheme}
            onUndo={undoLast}
            onDismiss={() => setLastChange(null)}
            onShowHistory={() => {
              setLastChange(null);
              setTab('history');
            }}
          />
        )}

        <View style={[styles.hero, { backgroundColor: appTheme.accentSoft }]}>
          <View style={[styles.heroIcon, { backgroundColor: appTheme.surface }]}>
            <Text style={styles.heroEmoji}>{app.spec.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: space(1) }}>
            <Text style={[type.title, { color: appTheme.text }]} numberOfLines={1}>
              {app.spec.name}
            </Text>
            {app.spec.description ? (
              <Text style={[type.caption, { color: appTheme.muted }]} numberOfLines={2}>
                {app.spec.description}
              </Text>
            ) : null}
            <View style={[styles.row, { flexWrap: 'wrap' }]}>
              <SourceBadge source={app.builtWith} />
              <Text style={[type.caption, { color: appTheme.subtle }]}>{app.spec.components.length} blocks</Text>
              <OfflineBadge spec={app.spec} html={htmlUsesAI(app.html)} />
            </View>
          </View>
        </View>

        <CustomCard state={custom} brief={app.spec.code} theme={appTheme} onRetry={() => void writeCustom(app.id, ai)} />

        <View style={styles.row}>
          <Chip
            label="Edit appearance"
            icon="color-palette-outline"
            theme={appTheme}
            selected={editingApp}
            onPress={() => {
              setSelected(null);
              setEditingApp((v) => !v);
            }}
          />
          <Text style={[type.caption, { color: appTheme.subtle, flex: 1 }]} numberOfLines={2}>
            Tap any block to edit just that block.
          </Text>
        </View>

        {/* Where this app's own AI runs, like von mini's Private mode but per app. */}
        <View style={{ gap: space(2) }}>
          <Segmented<AppAiMode>
            theme={appTheme}
            value={appMode}
            onChange={(m) => void setAppMode(m)}
            options={APP_AI_MODES.map((o) => ({
              ...o,
              icon: o.value === 'device' ? 'phone-portrait-outline' : o.value === 'cloud' ? 'cloud-outline' : 'git-compare-outline',
            }))}
          />
          <Text style={[type.caption, { color: modeProblem ? appTheme.danger : appTheme.subtle }]}>{modeNote}</Text>
        </View>

        {/* Keyed by app id, not by spec: editing a label must not remount the whole preview. */}
        <AppAiModeProvider mode={app.aiMode}>
          <SpecRenderer
            key={app.id}
            appId={app.id}
            spec={app.spec}
            selectable
            selectedKey={selected}
            onSelect={(k) => {
              setEditingApp(false);
              setSelected(k);
            }}
          />
        </AppAiModeProvider>

        <View style={[styles.footer, { borderColor: appTheme.border }]}>
          <Text style={[type.caption, { color: appTheme.subtle, flex: 1 }]}>
            {app.builtWith === 'starter'
              ? 'A ready-made app. Change it and it becomes yours.'
              : `Built from: “${app.request}”`}
          </Text>
          <IconButton
            icon={actionsOpen ? 'close' : 'ellipsis-horizontal'}
            label="More actions"
            theme={appTheme}
            onPress={() => setActionsOpen((v) => !v)}
          />
        </View>

        {actionsOpen && !menuOpen && actionsCard}
      </ScrollView>

      {/*
        The inspector is docked rather than placed in the scroll content: tapping a block must
        reveal its controls immediately, wherever the user happens to be scrolled to.
      */}
      {editorIndex !== null && (
        <View style={[styles.dock, { borderColor: appTheme.border, backgroundColor: appTheme.bg }]}>
          <ScrollView style={{ maxHeight: 330 }} contentContainerStyle={styles.dockBody} keyboardShouldPersistTaps="handled">
            <SpecEditor
              // Re-key on selection so the inspector's fields start from the spec's current text.
              key={`${app.id}:${editorIndex}`}
              spec={app.spec}
              index={editorIndex}
              onChange={(next, change) => edit(next, change, 'manual')}
              onClose={() => {
                setEditingApp(false);
                setSelected(null);
              }}
            />
          </ScrollView>
        </View>
      )}
    </View>
  );

  // One app at a time: when its code version is the current one, that's what the App tab shows.
  // Going back to the blocks (or to code) is an edit or a restore, kept in History.
  const codeView = (
    <View style={{ flex: 1, backgroundColor: appTheme.bg, paddingBottom: insets.bottom }}>
      {/* While the agent updates the app, it stays usable, with a bar saying so. */}
      {custom.kind !== 'none' && custom.kind !== 'ready' && (
        <UpdateBar
          appId={app.id}
          state={custom}
          theme={appTheme}
          onRetry={() => void writeCustom(app.id, ai)}
          onStop={canStopCustom(app.id) ? () => stopCustom(app.id) : undefined}
        />
      )}
      {/* Reminders are the phone's own notifications, so they stay native around the HTML. */}
      {app.spec.components
        .filter((c) => c.type === 'reminder' && c.id)
        .map((c) => (
          <View key={c.id} style={{ paddingHorizontal: space(4), paddingBottom: space(2) }}>
            <ReminderBlock appId={app.id} appName={app.spec.name} appEmoji={app.spec.emoji} c={c} theme={appTheme} />
          </View>
        ))}
      <AppAiModeProvider mode={app.aiMode}>
        <HtmlRunner appId={app.id} html={app.html ?? ''} accent={app.spec.accent} design={app.spec.design} />
      </AppAiModeProvider>
    </View>
  );
  // HTML is the app. First build: a building screen until it's ready (the blocks are only its plan,
  // or a stand-in the person can choose when it can't be built). Updates: the current HTML stays.
  const hasHtml = !!app.html && app.htmlFor !== '-';
  const showingCode = showsCode(app) || (!!app.spec.code && hasHtml);
  const appView = showingCode
    ? codeView
    : app.spec.code && !useSimple
      ? (
          <BuildingView
            app={app}
            state={custom}
            theme={appTheme}
            onRetry={() => void writeCustom(app.id, ai)}
            onStop={canStopCustom(app.id) ? () => stopCustom(app.id) : undefined}
            onUseSimple={() => setUseSimple(true)}
          />
        )
      : preview;

  const sidePanel = (
    <View style={[styles.side, { borderColor: appTheme.border, backgroundColor: appTheme.bg }]}>
      <View style={{ padding: space(3), paddingBottom: 0 }}>
        <Segmented_
          theme={appTheme}
          value={tab === 'history' ? 'history' : 'chat'}
          onChange={(v) => setTab(v)}
          chatDot={chatBusy}
        />
      </View>
      {tab === 'history' ? (
        <HistoryPanel appId={app.id} current={app.spec} version={chatVersion} onRestored={onRestored} />
      ) : (
        <ChatPanel
          appId={app.id}
          spec={app.spec}
          onShowApp={() => setTab('preview')}
          onLocalEdit={(next, change) => edit(next, change, 'manual')}
          onShowHistory={() => setTab('history')}
        />
      )}
    </View>
  );

  return (
    <>
      {/* A code app is held the way it's set to (landscape, or turning with the phone); everything else stays upright. */}
      <Stack.Screen options={{ headerShown: false, orientation: showingCode ? SCREEN_ORIENTATION[app.spec.orientation ?? 'portrait'] : 'portrait' }} />
      {/* The ⋯ in the header: the app's actions as a sheet, for every kind of app. */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenuOpen(false)} accessibilityLabel="Close menu">
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + space(3) }]} onPress={() => undefined}>
            <ScrollView contentContainerStyle={{ padding: space(3) }}>{actionsCard}</ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      {/* Lift everything above the keyboard (chat box, inspector, the app's own text fields). */}
      <View ref={keyboardRef} style={{ flex: 1, backgroundColor: appTheme.bg, paddingBottom: keyboardInset }}>
        <View
          style={[
            styles.header,
            {
              paddingTop: (Platform.OS === 'web' ? 0 : insets.top) + space(2),
              borderColor: appTheme.border,
              backgroundColor: appTheme.bg,
            },
          ]}
        >
          <IconButton icon="chevron-back" label="Back" theme={appTheme} onPress={goBack} />
          <Text style={[type.label, { color: appTheme.text, flex: 1 }]} numberOfLines={1}>
            {app.spec.emoji} {app.spec.name}
          </Text>
          {wide && (
            <ModePill
              status={ai.deviceStatus}
              online={ai.online}
              privateMode={ai.privateMode}
              locked={ai.locked}
              onPress={() => router.push('/settings')}
            />
          )}
          {rc.bool('sharing') && <IconButton icon="qr-code-outline" label="Share this app" theme={appTheme} onPress={() => void shareApp()} />}
          <IconButton icon="ellipsis-horizontal" label="More actions" theme={appTheme} onPress={() => setMenuOpen(true)} />
        </View>

        {wide ? (
          <View style={styles.wide}>
            <View style={styles.widePreview}>{appView}</View>
            <View style={styles.wideSide}>{sidePanel}</View>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: space(4), paddingBottom: space(2) }}>
              <Tabs theme={appTheme} value={tab} onChange={setTab} chatDot={chatBusy} />
            </View>
            {tab === 'preview' && appView}
            {tab === 'chat' && <ChatPanel
              appId={app.id}
              spec={app.spec}
              onShowApp={() => setTab('preview')}
              onLocalEdit={(next, change) => edit(next, change, 'manual')}
              onShowHistory={() => setTab('history')}
            />}
            {tab === 'history' && (
              <HistoryPanel appId={app.id} current={app.spec} version={chatVersion} onRestored={onRestored} />
            )}
          </View>
        )}
      </View>
      <PublishSheet
        visible={publishing}
        onClose={() => setPublishing(false)}
        app={app}
        theme={appTheme}
        onChanged={(next) => {
          setApp(next);
          appRef.current = next;
        }}
      />
      <ShareSheet visible={sharing} onClose={() => setSharing(false)} spec={app.spec} request={app.request} theme={appTheme} />
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Small local pieces
 * ------------------------------------------------------------------ */

function ActionRow({
  icon,
  title,
  body,
  onPress,
  theme,
  disabled,
  loading,
  danger,
  color: tint,
}: {
  icon: IconName;
  title: string;
  body?: string;
  onPress(): void;
  theme: ReturnType<typeof useTheme>;
  disabled?: boolean;
  loading?: boolean;
  danger?: boolean;
  /** The icon's colour, when it isn't the accent (a gold star). */
  color?: string;
}) {
  const color = danger ? theme.danger : (tint ?? theme.accent);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.action, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.actionIcon, { backgroundColor: danger ? `${theme.danger}18` : theme.accentSoft }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { color: danger ? theme.danger : theme.text }]}>{loading ? 'Working…' : title}</Text>
        {body ? <Text style={[type.caption, { color: theme.muted }]}>{body}</Text> : null}
      </View>
    </Pressable>
  );
}

/** The two-panel switcher used in the side column on wide screens. */
function Segmented_({
  value,
  onChange,
  theme,
  chatDot,
}: {
  value: 'chat' | 'history';
  onChange(v: 'chat' | 'history'): void;
  theme: ReturnType<typeof useTheme>;
  chatDot?: boolean;
}) {
  const options: { value: 'chat' | 'history'; label: string; icon: IconName; dot?: boolean }[] = [
    { value: 'chat', label: 'Chat', icon: 'chatbubble-ellipses-outline', dot: chatDot },
    { value: 'history', label: 'History', icon: 'time-outline' },
  ];
  return <Segmented theme={theme} value={value} onChange={onChange} options={options} />;
}

/** The stacked switcher used on phones. */
function Tabs({
  value,
  onChange,
  theme,
  chatDot,
}: {
  value: Tab;
  onChange(v: Tab): void;
  theme: ReturnType<typeof useTheme>;
  chatDot?: boolean;
}) {
  const options: { value: Tab; label: string; icon: IconName; dot?: boolean }[] = [
    { value: 'preview', label: 'App', icon: 'apps-outline' },
    { value: 'chat', label: 'Edit', icon: 'chatbubble-ellipses-outline', dot: chatDot },
    { value: 'history', label: 'History', icon: 'time-outline' },
  ];
  return (
    <FadeUp distance={4}>
      <Segmented theme={theme} value={value} onChange={onChange} options={options} />
    </FadeUp>
  );
}

const SCREEN_ORIENTATION = { portrait: 'portrait', landscape: 'landscape', auto: 'all' } as const;
const ORIENTATION_LABELS: Record<AppOrientation, string> = { portrait: 'Portrait', landscape: 'Landscape', auto: 'Auto-rotate' };

/** What the code writer is asked when the setting changes, so the layout fits it. */
const ORIENTATION_ASKS: Record<AppOrientation, string> = {
  portrait: 'The app is now shown in portrait (held upright). Rework the layout to fit a tall, narrow screen; keep every feature, its look and its saved data.',
  landscape: 'The app is now shown in landscape (held sideways: wide and short). Rework the layout for that shape: use the width, keep the main view within the height, put on-screen controls at the left and right edges; keep every feature, its look and its saved data.',
  auto: 'The app now rotates with the phone. Make the layout work both held upright and sideways (reflowing with CSS, canvases re-measured on resize); keep every feature, its look and its saved data.',
};
const DESIGN_ASKS: Record<AppDesign, string> = {
  own: 'Restyle the whole app with a design of its own that fits what it is: von mini’s theme classes and variables no longer exist, so define your own palette, type and components (with light and dark via :root[data-scheme="dark"]). Keep every feature, the layout logic, the wording and the saved data. Write the whole file.',
  vonmini: 'Restyle the whole app in von mini’s design system (its classes and variables are loaded now): drop the app’s own palette, fonts and component styles outside a game’s play area. Keep every feature, the wording and the saved data. Write the whole file.',
};

const styles = StyleSheet.create({
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '80%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  building: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space(6), gap: space(3) },
  buildSteps: { alignSelf: 'stretch', borderWidth: stroke, borderRadius: radius.lg, padding: space(4) },
  buildingIcon: { width: 88, height: 88, borderRadius: radius.xl, borderWidth: stroke, alignItems: 'center', justifyContent: 'center' },
  updateBar: { flexDirection: 'row', alignItems: 'center', gap: space(2), marginHorizontal: space(4), marginBottom: space(2), paddingHorizontal: space(3), paddingVertical: space(2), borderRadius: radius.md, borderWidth: stroke },
  customCard: { borderWidth: stroke, borderRadius: radius.lg, padding: space(4), gap: space(2) },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(4), padding: space(6) },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    paddingHorizontal: space(3),
    paddingBottom: space(2),
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wide: { flex: 1, flexDirection: 'row' },
  widePreview: { flex: 1 },
  wideSide: { width: 420, maxWidth: '45%' },
  side: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth },
  previewPage: { padding: space(4), paddingBottom: space(12), gap: space(4), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
  hero: { flexDirection: 'row', gap: space(4), padding: space(4), borderRadius: radius.xl, alignItems: 'center' },
  heroIcon: { width: 64, height: 64, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 34 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space(2), borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space(3) },
  dock: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space(3), paddingTop: space(3) },
  dockBody: { paddingBottom: space(3) },
  action: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  actionIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3, gap: 3 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: space(1),
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: radius.sm,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

/** Where the app's custom version stands: being written, ready to play, or why it isn't. */
function CustomCard({
  state,
  brief,
  theme,
  onRetry,
}: {
  state: CustomState;
  brief?: string;
  theme: Theme;
  onRetry(): void;
}) {
  // Once written, the code version simply is the app: nothing to announce.
  if (state.kind === 'none' || state.kind === 'ready') return null;
  const writing = state.kind === 'writing' || state.kind === 'pending';
  return (
    <View style={[styles.customCard, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.row}>
        {writing ? <ActivityIndicator color={theme.accent} /> : <Text style={{ fontSize: 20 }}>✨</Text>}
        <Text style={[type.label, { color: theme.text, flex: 1 }]}>
          {writing
            ? 'Finishing your app…'
            : state.kind === 'needs-cloud'
              ? 'The full version needs the internet'
              : 'Couldn’t finish the full version'}
        </Text>
      </View>
      <Text style={[type.caption, { color: theme.muted }]} numberOfLines={3}>
        {state.kind === 'failed'
          ? state.message
          : state.kind === 'needs-cloud'
            ? 'Gemini builds the full version in the cloud (with private mode off). Until then this simpler version works, offline too.'
            : writing
              ? 'Gemini is building the full version. Use this one meanwhile; it switches over by itself.'
              : brief}
      </Text>
      {state.kind === 'failed' && <Button label="Try again" icon="refresh" size="sm" variant="secondary" theme={theme} onPress={onRetry} />}
    </View>
  );
}

/** The first build of an app's HTML: what's happening, and what to do if it can't finish. */
function BuildingView({
  app,
  state,
  theme,
  onRetry,
  onStop,
  onUseSimple,
}: {
  app: SavedApp;
  state: CustomState;
  theme: Theme;
  onRetry(): void;
  /** Present while the app is being written and can be stopped. */
  onStop?: () => void;
  onUseSimple(): void;
}) {
  const working = state.kind === 'writing' || state.kind === 'pending' || state.kind === 'ready';
  useTick(working);
  return (
    <View style={[styles.building, { backgroundColor: theme.bg }]} accessibilityLiveRegion="polite">
      <View style={[styles.buildingIcon, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={{ fontSize: 44 }}>{app.spec.emoji}</Text>
      </View>
      <Text style={[type.title, { color: theme.text, textAlign: 'center' }]}>{app.spec.name}</Text>
      {working ? (
        <>
          <Text style={[type.headline, { color: theme.text, textAlign: 'center' }]}>Building your app…</Text>
          <View style={[styles.buildSteps, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <StepList steps={htmlSteps(customProgress(app.id), 'build', customStartedAt(app.id))} theme={theme} />
          </View>
          <Text style={[type.body, { color: theme.muted, textAlign: 'center' }]}>
            A game can take a couple of minutes. You can leave: it keeps going, and you’ll get a notification when it’s ready.
          </Text>
          {onStop && <Button label="Stop" icon="stop" variant="secondary" theme={theme} onPress={onStop} />}
        </>
      ) : (
        <>
          <Text style={[type.headline, { color: theme.text, textAlign: 'center' }]}>
            {state.kind === 'needs-cloud' ? 'Needs the internet to build' : state.kind === 'stopped' ? 'Stopped' : 'Couldn’t build it'}
          </Text>
          <Text style={[type.body, { color: theme.muted, textAlign: 'center' }]}>
            {state.kind === 'failed'
              ? state.message
              : state.kind === 'stopped'
                ? 'You stopped the build. Start it again whenever you like, or change what you asked for in Edit first.'
                : 'Gemini builds apps in the cloud (with private mode off). It starts by itself when you’re back online.'}
          </Text>
          {state.kind === 'failed' && <Button label="Try again" icon="refresh" theme={theme} onPress={onRetry} />}
          {state.kind === 'stopped' && <Button label="Build it" icon="refresh" theme={theme} onPress={onRetry} />}
          <Button label="Use the simple version for now" icon="apps-outline" variant="secondary" theme={theme} onPress={onUseSimple} />
        </>
      )}
    </View>
  );
}

/** Re-renders every second while `active`, for a live clock. */
function useTick(active: boolean) {
  const [, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
}

/** A slim bar over an app whose HTML the agent is updating (or couldn't update). */
function UpdateBar({
  appId,
  state,
  theme,
  onRetry,
  onStop,
}: {
  appId: string;
  state: CustomState;
  theme: Theme;
  onRetry(): void;
  onStop?: () => void;
}) {
  const working = state.kind === 'writing' || state.kind === 'pending' || state.kind === 'fixing';
  // The step it's on right now ("Writing the code · 180 lines"), so it's clearly moving.
  useTick(working);
  const step = htmlSteps(customProgress(appId), state.kind === 'fixing' ? 'fix' : 'update', customStartedAt(appId)).at(-1)?.label;
  return (
    <View style={[styles.updateBar, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]} accessibilityLiveRegion="polite">
      {working ? <ActivityIndicator color={theme.accent} /> : <Text>⚠️</Text>}
      <Text style={[type.caption, { color: theme.text, flex: 1, fontWeight: '700' }]} numberOfLines={2}>
        {state.kind === 'fixing'
          ? `Fixing a problem in this app: ${step}`
          : working
          ? `Updating your app: ${step}. Keep using it; it switches when ready.`
          : state.kind === 'needs-cloud'
            ? 'Your change will be applied when you’re online.'
            : state.kind === 'stopped'
              ? 'Update stopped. The app is as it was.'
            : `Couldn’t apply the change: ${state.kind === 'failed' ? state.message : ''}`}
      </Text>
      {working && onStop && <Button label="Stop" size="sm" variant="secondary" theme={theme} onPress={onStop} />}
      {(state.kind === 'failed' || state.kind === 'stopped') && (
        <Button label={state.kind === 'stopped' ? 'Update' : 'Retry'} size="sm" variant="secondary" theme={theme} onPress={onRetry} />
      )}
    </View>
  );
}
