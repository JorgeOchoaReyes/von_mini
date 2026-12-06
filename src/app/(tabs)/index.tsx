import { writeCustom } from '../../chat/customJobs';
import { useRemoteConfig } from '../../remote/remoteConfig';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Image, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAI } from '../../ai/AIContext';
import { StoppedError } from '../../ai/stoppable';
import { backgroundWork } from '../../ai/background';
import { buildAppProgressive, type BuildEvent, type ProgressStep, type SpecPeek } from '../../ai/hybrid';
import { asFullApp } from '../../ai/requestRules';
import { onCloudWait } from '../../ai/engineSelect';
import { ensureAlertPermission, notify, notifyIfInBackground } from '../../alerts/notifications';
import { AddShared } from '../../share/AddShared';
import { AppTile } from '../../ui/AppTile';
import { ARCADE_IDS, STARTERS } from '../../spec/starters';
import { MicButton } from '../../voice/MicButton';
import { attachPhotos } from '../../media/attached';
import { AttachButton, PhotoTray } from '../../media/PhotoUI';
import type { Photo } from '../../media/photos';
import { starredFirst, useStars } from '../../storage/stars';
import { listApps, newId, pushVersion, saveApp, type SavedApp } from '../../storage/store';
import {
  Button,
  Card,
  Chip,
  Composer,
  EmptyState,
  Icon,
  IconButton,
  ModePill,
  Segmented,
  SpecSkeleton,
  StepList,
  type IconName,
} from '../../ui/components';
import { UsageNote } from '../../ui/UsageCard';
import { canDelete, confirmDeleteApp, confirmDeleteApps } from '../../ui/deleteApp';
import { haptics } from '../../ui/haptics';
import { Halftone } from '../../ui/Halftone';
import { Drift, FadeUp, Pulse } from '../../ui/motion';
import { stroke, alpha, MAX_WIDTH, radius, setSchemePref, space, type, useSchemePref, useTheme } from '../../ui/theme';
import { MIC_OVERHANG } from '../../ui/BottomBar';

/** Which shelf of the app gallery is showing. */
type Shelf = 'mine' | 'ready';

const IDEAS: { label: string; icon: IconName; prompt: string }[] = [
  { label: 'Interview practice', icon: 'mic-outline', prompt: 'Help me practice answering tough interview questions out loud' },
  { label: 'Arcade game', icon: 'game-controller-outline', prompt: 'A space shooter game where a cat ship fights fish invaders' },
  { label: 'Bedtime story', icon: 'moon-outline', prompt: "A bedtime story about a little fox who can't fall asleep, read aloud with gentle animated pictures" },
  { label: 'Manga', icon: 'book-outline', prompt: 'A short manga about a shy ninja girl on her first mission, with speech bubbles and action panels' },
  { label: 'Anime short', icon: 'film-outline', prompt: 'An animated anime short about a small robot who dreams of being a chef' },
  { label: 'Short story', icon: 'create-outline', prompt: 'Write a short mystery story in chapters about a lighthouse keeper who finds a message in a bottle' },
  { label: 'Mood journal', icon: 'happy-outline', prompt: 'A journal that tags my mood' },
  { label: 'Habit tracker', icon: 'repeat', prompt: 'A habit tracker that reflects on my week' },
  { label: 'Expense notes', icon: 'wallet-outline', prompt: 'An expense logger that categorizes what I buy' },
  { label: 'Tone fixer', icon: 'mail-outline', prompt: 'Rewrite my messages in a different tone' },
  { label: 'Flashcards', icon: 'school-outline', prompt: 'Make flashcards from my study notes' },
  { label: 'Meeting notes', icon: 'document-text-outline', prompt: 'Turn meeting notes into action items' },
  { label: 'Recipe scaler', icon: 'restaurant-outline', prompt: 'Scale a recipe and get ideas from my fridge' },
  { label: 'Workout log', icon: 'barbell-outline', prompt: 'A workout log that suggests what to train next' },
];

export default function Home() {
  const theme = useTheme();
  const ai = useAI();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const [request, setRequest] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [apps, setApps] = useState<SavedApp[]>([]);

  // Live build state, so the hero can show what is happening while the spec streams in.
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [peek, setPeek] = useState<SpecPeek | null>(null);
  const [partial, setPartial] = useState('');
  const [retrying, setRetrying] = useState(false);
  // Seconds left while we wait out a per-minute cloud limit, so a build never looks stuck.
  const [waitLeft, setWaitLeft] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const off = onCloudWait((ms) => {
      clearInterval(timer);
      const until = Date.now() + ms;
      setWaitLeft(Math.ceil(ms / 1000));
      timer = setInterval(() => {
        const left = Math.ceil((until - Date.now()) / 1000);
        setWaitLeft(Math.max(0, left));
        if (left <= 0) clearInterval(timer);
      }, 250);
    });
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);
  const [building, setBuilding] = useState<string | null>(null);
  const builtRef = useRef(false);
  /** Stops the build in flight (its late result is discarded). */
  const stopBuild = useRef<(() => void) | null>(null);

  useFocusEffect(
    useCallback(() => {
      listApps().then(setApps);
    }, []),
  );


  const onEvent = useCallback((e: BuildEvent) => {
    if (e.type === 'step') {
      setSteps((prev) => {
        const next = prev.map((s) => (s.id === e.step.id ? e.step : s.state === 'active' ? { ...s, state: 'done' as const } : s));
        return next.some((s) => s.id === e.step.id) ? next : [...next, e.step];
      });
    } else if (e.type === 'peek') setPeek(e.peek);
    else if (e.type === 'partial') setPartial(e.text);
    else if (e.type === 'retry') setRetrying(true);
    else if (e.type === 'fallback') {
      // Start the visible pipeline over, headed by why it switched.
      setSteps([{ id: 'fallback', label: 'Cloud is busy, so Gemini Nano is designing it on this device', state: 'done' }]);
      setPeek(null);
      setPartial('');
    }
  }, []);

  // Every app is built in code (HTML, by Gemini in the cloud), with its blocks as the plan. The
  // blocks show at once and stay as the offline fallback; the code replaces them when it's ready.
  const rc = useRemoteConfig();
  const asCode = rc.bool('build_as_code');

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const build = async (text: string) => {
    const attached = photos;
    const value = text.trim() || (attached.length ? 'An app made from this photo' : '');
    if (!value || building) return;
    setPhotos([]);
    setPhotoError(null);
    haptics.medium();
    ai.warmUp();
    setBuilding(value);
    setError(null);
    setSteps([]);
    setPeek(null);
    setPartial('');
    setRetrying(false);
    builtRef.current = false;
    // Ask once (Android 13+) so we can say "your app is ready" if the user switches away mid-build.
    void ensureAlertPermission().catch(() => false);
    // Keeps going if the user switches apps (see background.ts).
    const run = backgroundWork('Building your app…', () => buildAppProgressive(value, ai, onEvent), {
      resumeNote: { title: 'Your app is almost ready', body: 'Your phone paused the build. Open von mini to finish it.', url: '/' },
    });
    stopBuild.current = run.stop;
    try {
      const built = await run.promise;
      const source = built.source;
      // Asked for code: make sure the design carries a brief, so the custom version gets written.
      // Offline or in private mode the brief waits, and the code is written once the cloud is back.
      // A photo only helps the code writer, so a build with one always gets a code version.
      const briefed =
        (asCode || attached.length) && !built.spec.code
          ? { ...built.spec, code: `Build it exactly as asked${attached.length ? ', using the attached photo' : ''}: "${value.slice(0, 400)}"` }
          : built.spec;
      // A new app in code designs its own look, held the way it's meant to be used.
      const spec = briefed.code ? asFullApp(value, briefed) : briefed;
      const app: SavedApp = {
        id: newId(),
        request: value,
        spec,
        builtWith: source,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveApp(app);
      attachPhotos(app.id, attached);
      // Start building the HTML now, not when its screen opens, so it's under way wherever you go.
      if (app.spec.code) void writeCustom(app.id, ai);
      await pushVersion(app.id, spec, [`Built “${spec.name}” from your description.`], 'build', source);
      builtRef.current = true;
      haptics.success();
      setRequest('');
      // An app built in code is announced by writeCustom once it really works; offline it waits.
      if (!app.spec.code) void notifyIfInBackground({
        title: `${spec.emoji} ${spec.name} is ready`,
        body: 'Your app is built. Tap to open it.',
        url: `/app/${app.id}`,
      });
      router.push({ pathname: '/app/[id]', params: { id: app.id } });
    } catch (e) {
      // Stopped by the user: back to the prompt, which still holds what they typed.
      if (e instanceof StoppedError) return;
      haptics.error();
      const message = e instanceof Error ? e.message : String(e);
      setError(message);
      // Always notify on failure, even with the app open: the build may have been left running.
      void notify({ title: 'Couldn’t build your app', body: message.slice(0, 180), url: '/' });
    } finally {
      stopBuild.current = null;
      setBuilding(null);
      setSteps([]);
      setPeek(null);
      setPartial('');
    }
  };

  const openApp = useCallback((id: string) => router.push({ pathname: '/app/[id]', params: { id } }), []);
  // Long-press an app to start selecting; tap others to add them; delete them all at once.
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const refresh = useCallback(() => void listApps().then(setApps), []);
  const toggle = useCallback((app: SavedApp) => {
    if (!canDelete(app)) {
      haptics.error();
      return;
    }
    setSelection((cur) => {
      const next = new Set(cur ?? []);
      if (next.has(app.id)) next.delete(app.id);
      else next.add(app.id);
      return next.size ? next : null;
    });
  }, []);
  const startSelecting = useCallback(
    (app: SavedApp) => {
      // A ready-made app nobody changed can't be deleted: say so, as before.
      if (!canDelete(app)) return confirmDeleteApp(app, refresh);
      setSelection((cur) => (cur ? cur : new Set([app.id])));
    },
    [refresh],
  );
  const selecting = selection !== null;
  // Back closes the selection instead of leaving the screen.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelection(null);
      return true;
    });
    return () => sub.remove();
  }, [selecting]);
  const schemePref = useSchemePref();
  const [adding, setAdding] = useState(false);
  const isStarter = (a: SavedApp) => STARTERS.some((s) => s.id === a.id);
  const mine = apps.filter((a) => !isStarter(a));
  const ready = apps.filter((a) => isStarter(a) && !ARCADE_IDS.has(a.id));
  // Show your own apps once you have some; until then, the ready-made shelf.
  const [shelfChoice, setShelfChoice] = useState<Shelf | null>(null);
  const shelf: Shelf = shelfChoice ?? (mine.length ? 'mine' : 'ready');
  useStars();
  const shown = starredFirst(shelf === 'mine' ? mine : ready);
  const selectable = shown.filter(canDelete);
  const deleteSelected = () => {
    const chosen = apps.filter((a) => selection?.has(a.id));
    confirmDeleteApps(chosen, () => {
      setSelection(null);
      refresh();
    });
  };

  // The bottom bar's voice button sends what was said here to build it (params.at keeps a repeat
  // of the same request from being ignored).
  const params = useLocalSearchParams<{ build?: string; at?: string }>();
  const buildRef = useRef(build);
  useEffect(() => {
    buildRef.current = build;
  });
  useEffect(() => {
    if (!params.build || !params.at) return;
    void buildRef.current(params.build);
  }, [params.at, params.build]);

  return (
    <>
      <ScrollView
        style={{ backgroundColor: theme.bg }}
        contentContainerStyle={[
          styles.page,
          { paddingTop: (Platform.OS === 'web' ? 0 : insets.top) + space(4), paddingBottom: MIC_OVERHANG + space(8) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <FadeUp style={styles.brandRow} distance={6}>
          <View style={styles.brand}>
            <Image source={require('../../../assets/logo.png')} style={styles.logo} accessibilityIgnoresInvertColors />
            <Text style={[type.title, { color: theme.text }]}>von mini</Text>
          </View>
          <View style={{ flex: 1 }} />
          {rc.bool('explore') && (
            <IconButton icon="compass-outline" label="Explore apps people made" theme={theme} color={theme.text} onPress={() => router.push('/explore')} />
          )}
          <IconButton icon="qr-code-outline" label="Add a shared app" theme={theme} color={theme.text} onPress={() => setAdding(true)} />
          {/* One tap cycles the look: follow the system, light (paper), dark (night comic). */}
          <IconButton
            icon={schemePref === 'system' ? 'contrast-outline' : schemePref === 'light' ? 'sunny-outline' : 'moon-outline'}
            label={`Appearance: ${schemePref}. Tap to change`}
            theme={theme}
            color={theme.text}
            onPress={() => setSchemePref(schemePref === 'system' ? 'light' : schemePref === 'light' ? 'dark' : 'system')}
          />
          <ModePill
            status={ai.deviceStatus}
            online={ai.online}
            privateMode={ai.privateMode}
            locked={ai.locked}
            onPress={() => router.push('/settings')}
          />
        </FadeUp>

        {/* Prompt-first hero: the whole product starts here. */}
        <FadeUp delay={40}>
          <View style={[styles.hero, { backgroundColor: theme.surface, borderColor: theme.border, boxShadow: theme.shadow }]}>
            {/* Ben-Day dots in the panel corner, drifting slightly: comic shading, kept off the text. */}
            <Drift style={styles.heroDots} range={6} duration={12000}>
              <Halftone color={theme.accentAlt} cols={11} rows={8} spacing={15} maxDot={10} from="top-right" />
            </Drift>
            <View style={{ gap: space(2) }}>
              <Text style={[type.display, { color: theme.text }]}>What do you want to build?</Text>
              <Text style={[type.body, { color: theme.muted }]}>
                Describe it in a sentence. Ready in seconds, and your data stays on this phone.
              </Text>
            </View>
            <Composer
              value={request}
              onChange={setRequest}
              onSubmit={() => build(request)}
              placeholder={photos.length ? 'What should the app do with this photo?' : 'A journal that tags my mood…'}
              theme={theme}
              busy={!!building}
              onStop={() => stopBuild.current?.()}
              minHeight={64}
              sendLabel="Build app"
              attached={photos.length > 0}
              accessory={
                <View style={styles.accessory}>
                  {!building && (
                    <AttachButton
                      theme={theme}
                      onPhoto={(p) => {
                        setPhotoError(null);
                        setPhotos((cur) => [...cur, p].slice(-3));
                      }}
                      onError={setPhotoError}
                    />
                  )}
                  {/* Say the idea instead of typing it; the app is built as soon as you stop talking. */}
                  <MicButton theme={theme} size={40} label="Describe your app out loud" onPartial={setRequest} onFinal={(t) => build(t)} />
                </View>
              }
            />
            {photoError ? <Text style={[type.caption, { color: theme.danger }]}>{photoError}</Text> : null}
            <PhotoTray photos={photos} onRemove={(i) => setPhotos((cur) => cur.filter((_, j) => j !== i))} theme={theme} />
            <UsageNote theme={theme} />
            {/* Scrolling on phones keeps the hero short; wrapping on wide screens uses the space. */}
            <ScrollView
              horizontal={!wide}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.ideas, wide && styles.ideasWrap]}
            >
              {IDEAS.map((idea) => (
                <Chip
                  key={idea.label}
                  label={idea.label}
                  icon={idea.icon}
                  theme={theme}
                  onPress={() => {
                    setRequest(idea.prompt);
                  }}
                />
              ))}
            </ScrollView>
          </View>
        </FadeUp>

        {/* Live build progress: real pipeline phases, plus the app taking shape as it streams. */}
        {building && (
          <FadeUp>
            <Card theme={theme} style={{ gap: space(4) }}>
              <View style={styles.row}>
                <Pulse color={theme.accent} />
                <Text style={[type.label, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                  Building “{building}”
                </Text>
                {waitLeft > 0 ? (
                  <Text style={[type.caption, { color: theme.warning }]}>busy, trying again in {waitLeft}s…</Text>
                ) : (
                  retrying && <Text style={[type.caption, { color: theme.warning }]}>retrying…</Text>
                )}
                <Button label="Stop" icon="stop" size="sm" variant="secondary" theme={theme} onPress={() => stopBuild.current?.()} />
              </View>

              <View style={styles.buildBody}>
                <View style={{ flexGrow: 1, flexBasis: 200, gap: space(3) }}>
                  <StepList steps={steps} theme={theme} />
                </View>
                <View style={[styles.peek, { borderColor: theme.border, backgroundColor: theme.bgAlt }]}>
                  {peek?.name ? (
                    <FadeUp style={{ gap: space(2) }} distance={4}>
                      <Text style={styles.peekEmoji}>{peek.emoji || '✨'}</Text>
                      <Text style={[type.label, { color: theme.text }]} numberOfLines={2}>
                        {peek.name}
                      </Text>
                      {peek.description ? (
                        <Text style={[type.caption, { color: theme.muted }]} numberOfLines={3}>
                          {peek.description}
                        </Text>
                      ) : null}
                      <Text style={[type.caption, { color: theme.subtle }]}>
                        {peek.components} block{peek.components === 1 ? '' : 's'}
                      </Text>
                    </FadeUp>
                  ) : (
                    <SpecSkeleton theme={theme} />
                  )}
                </View>
              </View>

              {partial ? (
                <Text style={[type.mono, { color: theme.subtle }]} numberOfLines={2}>
                  {partial.slice(-160)}
                </Text>
              ) : null}
            </Card>
          </FadeUp>
        )}

        {error && (
          <Card theme={theme} style={[styles.row, { borderColor: alpha(theme.danger, 0.4) }]}>
            <Icon name="alert-circle-outline" size={18} color={theme.danger} />
            <Text style={[type.caption, { color: theme.danger, flex: 1 }]}>{error}</Text>
            <Button label="Settings" size="sm" variant="secondary" theme={theme} onPress={() => router.push('/settings')} />
          </Card>
        )}

        {/* Two shelves: the apps you made, and the ones that ship with von mini. All stored on
            this device. */}
        <View style={{ gap: space(4) }}>
          <Segmented<Shelf>
            theme={theme}
            value={shelf}
            onChange={(v) => {
              setSelection(null);
              setShelfChoice(v);
            }}
            options={[
              { value: 'mine', label: `My apps${mine.length ? ` · ${mine.length}` : ''}`, icon: 'person-outline' },
              { value: 'ready', label: `Ready-made · ${ready.length}`, icon: 'cube-outline' },
            ]}
          />
          {shown.length === 0 ? (
            <EmptyState
              icon="sparkles-outline"
              title="No apps yet"
              body="Describe one above, or tap the mic below and say what you want. Your apps stay on this device."
              theme={theme}
            />
          ) : (
            <>
              {selecting && (
                <FadeUp distance={6}>
                  <View style={[styles.selectBar, { borderColor: theme.border, backgroundColor: theme.surface }]}>
                    <Text style={[type.label, { color: theme.text, flex: 1 }]}>
                      {selection.size} selected
                    </Text>
                    {selection.size < selectable.length && (
                      <Button label="All" size="sm" variant="ghost" theme={theme} onPress={() => setSelection(new Set(selectable.map((a) => a.id)))} />
                    )}
                    <Button label="Cancel" size="sm" variant="secondary" theme={theme} onPress={() => setSelection(null)} />
                    <Button label="Delete" icon="trash-outline" size="sm" variant="danger" theme={theme} onPress={deleteSelected} />
                  </View>
                </FadeUp>
              )}
              <View style={styles.grid}>
                {shown.map((app, i) => (
                  <FadeUp key={`${shelf}:${app.id}`} delay={Math.min(i * 40, 240)} style={styles.tileWrap}>
                    <AppTile
                      app={app}
                      onOpen={selecting ? () => toggle(app) : openApp}
                      onLongPress={selecting ? toggle : startSelecting}
                      selected={selecting ? selection.has(app.id) : undefined}
                      longPressHint="Long-press to select apps to delete"
                    />
                  </FadeUp>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
      <AddShared visible={adding} onClose={() => setAdding(false)} theme={theme} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space(4), gap: space(6), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
  accessory: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  selectBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    borderWidth: stroke,
    borderRadius: radius.lg,
    paddingHorizontal: space(4),
    paddingVertical: space(2),
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  logo: { width: 40, height: 40, borderRadius: radius.sm },
  hero: {
    borderWidth: stroke,
    borderRadius: radius.xl,
    padding: space(5),
    gap: space(4),
    overflow: 'hidden',
  },
  // Sized to the dot grid (11 x 8 at 15 px) so the panel's clipping doesn't hide it.
  heroDots: { position: 'absolute', top: space(2), right: space(1), width: 11 * 15 + 8, height: 8 * 15 },
  ideas: { gap: space(2), paddingRight: space(4) },
  // A vertical ScrollView's content container is a column by default, so wrapping needs the row
  // direction spelled out — otherwise every chip lands on its own line.
  ideasWrap: { flexDirection: 'row', flexWrap: 'wrap', paddingRight: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  buildBody: { flexDirection: 'row', gap: space(4), flexWrap: 'wrap' },
  peek: { minWidth: 168, flexGrow: 1, flexBasis: 168, borderWidth: stroke, borderRadius: radius.lg, padding: space(4), gap: space(1) },
  peekEmoji: { fontSize: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
  tileWrap: { flexBasis: '47%', flexGrow: 1, minWidth: 240 },
});
