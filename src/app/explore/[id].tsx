/**
 * One Explore listing: try it right here, add a copy to My apps, like or report it. Its author
 * can unpublish it; admins can hide, restore or remove it, and stop its author from publishing.
 *
 * Code apps run in the same sandbox as your own (no internet, no other apps' data), under a
 * preview id of their own, so trying one never touches your apps.
 */
import { createURL } from 'expo-linking';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '../../auth/account';
import {
  addCopy,
  getListing,
  getPayload,
  hasLiked,
  isBlocked,
  marketMessage,
  REPORT_REASONS,
  report,
  setBlocked,
  setLiked,
  setStatus,
  SignInNeeded,
  unpublish,
  type Listing,
  type ListingPayload,
} from '../../market/market';
import { SignInCard } from '../../market/SignInCard';
import { HtmlRunner } from '../../runtime/HtmlRunner';
import { BLOCK } from '../../share/blocks';
import { Button, Card, Chip, EmptyState, Icon, relativeTime } from '../../ui/components';
import { haptics } from '../../ui/haptics';
import { FadeUp, PopIn } from '../../ui/motion';
import { MAX_WIDTH, radius, space, stroke, type, useTheme } from '../../ui/theme';

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount();
  const [listing, setListing] = useState<Listing | null>(null);
  const [payload, setPayload] = useState<ListingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [liked, setLikedState] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [signInFor, setSignInFor] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [authorBlocked, setAuthorBlocked] = useState<boolean | null>(null);
  const theme = useTheme(payload?.spec.accent);

  useEffect(() => {
    let alive = true;
    Promise.all([getListing(String(id)), getPayload(String(id))])
      .then(([l, p]) => {
        if (!alive) return;
        if (!l) throw Object.assign(new Error('gone'), { code: 'not-found' });
        setListing(l);
        setPayload(p);
      })
      .catch((e: unknown) => alive && setError(marketMessage(e)));
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!account.signedIn) return;
    void hasLiked(String(id)).then(setLikedState).catch(() => undefined);
  }, [id, account.signedIn]);

  useEffect(() => {
    if (account.admin && listing) void isBlocked(listing.authorUid).then(setAuthorBlocked).catch(() => undefined);
  }, [account.admin, listing]);

  // Runs an action; a missing sign-in opens the sign-in card instead of an error.
  const run = useCallback(async (name: string, job: () => Promise<void>) => {
    setBusy(name);
    setNote(null);
    try {
      await job();
    } catch (e) {
      if (e instanceof SignInNeeded) setSignInFor(e.message.replace(/\.$/, ''));
      else {
        haptics.error();
        setNote(marketMessage(e));
      }
    } finally {
      setBusy(null);
    }
  }, []);

  const toggleLike = () =>
    run('like', async () => {
      if (!listing) return;
      const next = !liked;
      await setLiked(listing.id, next);
      haptics.tap();
      setLikedState(next);
      setListing({ ...listing, likes: Math.max(0, listing.likes + (next ? 1 : -1)) });
    });

  const add = () =>
    run('add', async () => {
      if (!listing || !payload) return;
      const app = await addCopy(listing, payload);
      haptics.success();
      router.replace({ pathname: '/app/[id]', params: { id: app.id } });
    });

  const sendReport = (reason: string) =>
    run('report', async () => {
      if (!listing) return;
      await report(listing.id, reason);
      setReporting(false);
      haptics.success();
      setNote('Thanks for reporting it. An admin will take a look.');
    });

  const confirm = (title: string, body: string, yes: string, job: () => Promise<void>) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${body}`)) void job();
      return;
    }
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel' },
      { text: yes, style: 'destructive', onPress: () => void job() },
    ]);
  };

  const remove = () =>
    confirm('Remove from Explore?', 'Nobody will be able to find or open it. Copies people already added stay theirs.', 'Remove', () =>
      run('remove', async () => {
        if (!listing) return;
        await unpublish(listing.id);
        haptics.success();
        router.back();
      }),
    );

  const moderate = (status: 'live' | 'hidden') =>
    run(status, async () => {
      if (!listing) return;
      await setStatus(listing.id, status);
      setListing({ ...listing, status, reports: status === 'live' ? 0 : listing.reports });
      setNote(status === 'live' ? 'Restored: it’s back on Explore.' : 'Hidden: only you and its author can see it.');
    });

  const block = () =>
    confirm(
      authorBlocked ? `Let ${listing?.authorName} publish again?` : `Stop ${listing?.authorName} from publishing?`,
      authorBlocked ? 'They can publish to Explore again.' : 'Their published apps stay until you hide or remove them.',
      authorBlocked ? 'Allow' : 'Block',
      () =>
        run('block', async () => {
          if (!listing) return;
          await setBlocked(listing.authorUid, !authorBlocked);
          setAuthorBlocked(!authorBlocked);
        }),
    );

  if (error || !listing || !payload) {
    return (
      <>
        <Stack.Screen options={{ title: 'Explore' }} />
        <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.page}>
          {error ? (
            <EmptyState icon="compass-outline" title="Couldn’t open this" body={error} theme={theme} />
          ) : (
            <View style={styles.loading}>
              <ActivityIndicator color={theme.accent} />
            </View>
          )}
        </ScrollView>
      </>
    );
  }

  const mine = account.signedIn && account.uid === listing.authorUid;
  const spec = payload.spec;

  return (
    <>
      <Stack.Screen options={{ title: listing.title }} />
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <FadeUp>
          <View style={[styles.hero, { backgroundColor: theme.accentSoft }]}>
            <PopIn>
              <View style={[styles.icon, { backgroundColor: theme.surface }]}>
                <Text style={styles.emoji}>{listing.emoji}</Text>
              </View>
            </PopIn>
            <Text style={[type.title, { color: theme.text, textAlign: 'center' }]}>{listing.title}</Text>
            <Text style={[type.caption, { color: theme.muted, textAlign: 'center' }]}>
              by {listing.authorName}
              {listing.updatedAt ? ` · ${relativeTime(listing.updatedAt)}` : ''}
            </Text>
            {listing.description ? <Text style={[type.body, { color: theme.text, textAlign: 'center' }]}>{listing.description}</Text> : null}
            {listing.status === 'hidden' && (
              <View style={[styles.badge, { borderColor: theme.danger }]}>
                <Icon name="eye-off-outline" size={14} color={theme.danger} />
                <Text style={[type.caption, { color: theme.danger }]}>Hidden for review · {listing.reports} reports</Text>
              </View>
            )}
          </View>
        </FadeUp>

        <View style={styles.actions}>
          <Button label="Add to my apps" icon="add" theme={theme} loading={busy === 'add'} disabled={!!busy} onPress={() => void add()} style={{ flex: 1 }} />
          <Button
            label={`${liked ? 'Liked' : 'Like'} · ${listing.likes}`}
            icon={liked ? 'heart' : 'heart-outline'}
            variant="secondary"
            theme={theme}
            loading={busy === 'like'}
            disabled={!!busy}
            onPress={() => void toggleLike()}
          />
        </View>

        {signInFor && <SignInCard theme={theme} why={signInFor} onSignedIn={() => setSignInFor(null)} />}
        {note && <Text style={[type.caption, { color: theme.text, textAlign: 'center' }]}>{note}</Text>}

        {payload.html ? (
          <FadeUp delay={60}>
            <View style={[styles.preview, { borderColor: theme.border, backgroundColor: theme.surface }]}>
              <HtmlRunner appId={`listing-${listing.id}`} html={payload.html} accent={spec.accent} design={spec.design} />
            </View>
            <Text style={[type.caption, { color: theme.subtle, textAlign: 'center', marginTop: space(2) }]}>
              A preview: add it to your apps to keep what you do in it.
            </Text>
          </FadeUp>
        ) : (
          <FadeUp delay={60}>
            <Card theme={theme} style={{ gap: space(3) }}>
              <Text style={[type.headline, { color: theme.text }]}>What’s inside</Text>
              {spec.components.map((c, i) => (
                <View key={i} style={styles.row}>
                  <Icon name={BLOCK[c.type].icon} size={16} color={theme.accent} />
                  <Text style={[type.caption, { color: theme.subtle, width: 76 }]}>{BLOCK[c.type].kind}</Text>
                  <Text style={[type.body, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                    {c.label ?? c.text ?? ''}
                  </Text>
                </View>
              ))}
            </Card>
          </FadeUp>
        )}

        <Card theme={theme} style={{ gap: space(2) }}>
          {[
            ['lock-closed-outline', 'It runs sandboxed: no internet, and no access to your other apps or anything on your phone.'],
            ['person-outline', `Your copy is yours: what you type stays on this phone and never goes to ${listing.authorName}.`],
          ].map(([icon, text]) => (
            <View key={icon} style={styles.row}>
              <Icon name={icon as 'lock-closed-outline'} size={16} color={theme.success} />
              <Text style={[type.caption, { color: theme.text, flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </Card>

        <Button
          label="Share"
          icon="share-social-outline"
          variant="secondary"
          theme={theme}
          onPress={() => void Share.share({ message: `${listing.title} on von mini Explore: ${createURL(`/explore/${listing.id}`)}` }).catch(() => undefined)}
        />

        {!mine &&
          (reporting ? (
            <Card theme={theme} style={{ gap: space(3) }}>
              <Text style={[type.label, { color: theme.text }]}>What’s wrong with it?</Text>
              <View style={styles.chips}>
                {REPORT_REASONS.map((r) => (
                  <Chip key={r} label={r} theme={theme} disabled={!!busy} onPress={() => void sendReport(r)} />
                ))}
              </View>
              <Button label="Cancel" variant="ghost" size="sm" theme={theme} onPress={() => setReporting(false)} />
            </Card>
          ) : (
            <Button label="Report" icon="flag-outline" variant="ghost" theme={theme} onPress={() => setReporting(true)} />
          ))}

        {(mine || account.admin) && (
          <Card theme={theme} style={{ gap: space(2) }}>
            <Text style={[type.label, { color: theme.text }]}>{account.admin && !mine ? 'Admin' : 'Your listing'}</Text>
            {account.admin &&
              (listing.status === 'live' ? (
                <Button label="Hide for review" icon="eye-off-outline" variant="secondary" theme={theme} loading={busy === 'hidden'} disabled={!!busy} onPress={() => void moderate('hidden')} />
              ) : (
                <Button label="Restore to Explore" icon="eye-outline" variant="secondary" theme={theme} loading={busy === 'live'} disabled={!!busy} onPress={() => void moderate('live')} />
              ))}
            {account.admin && !mine && authorBlocked !== null && (
              <Button
                label={authorBlocked ? 'Let the author publish again' : 'Stop the author publishing'}
                icon="hand-left-outline"
                variant="secondary"
                theme={theme}
                loading={busy === 'block'}
                disabled={!!busy}
                onPress={block}
              />
            )}
            <Button label="Remove from Explore" icon="trash-outline" variant="danger" theme={theme} loading={busy === 'remove'} disabled={!!busy} onPress={remove} />
          </Card>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  page: { padding: space(4), paddingBottom: space(12), gap: space(4), maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' },
  loading: { alignItems: 'center', paddingVertical: space(12) },
  hero: { borderRadius: radius.xl, padding: space(6), alignItems: 'center', gap: space(2) },
  icon: { width: 72, height: 72, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 38 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: space(1), borderWidth: stroke, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1) },
  actions: { flexDirection: 'row', gap: space(3), alignItems: 'center' },
  preview: { height: 560, borderRadius: radius.lg, borderWidth: stroke, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space(2) },
});
