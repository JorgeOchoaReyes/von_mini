# von mini — #BuildHybridAI 2026 submission

Everything a judge, or the person filling in the Devpost form, needs: the contest rules we are
being judged against, the project text, the demo video script, testing instructions, and a
checklist mapping every requirement and judging criterion to evidence in this repository.

- **Repo:** https://github.com/JorgeOchoaReyes/von_mini (public, Apache-2.0)
- **Platforms:** Android **and** Web (Chrome) — one hybrid SDK, two platforms
- **Built with:** Firebase AI Logic (hybrid inference) · Gemini Nano 4 · Gemini (cloud) · Expo SDK 58 / React Native 0.88 · TypeScript

---

## 1. The contest, in short

Read from the official rules and the Devpost page on **2026-11-22** (`#BuildHybridAI 2026`,
firebasehybridaihackathon.devpost.com).

| Item | Detail |
|---|---|
| Submission period | **Nov 11, 2026 13:30 PT → Nov 30, 2026 14:00 PT** |
| Judging period | Dec 10, 2026 09:00 PT → Dec 16, 2026 14:00 PT |
| Winners announced | On or around Dec 21, 2026 12:00 PT |
| Grand Prize | $10,000 + interview + featured blog post + social mention |
| Runner-ups | $7,000 (1st) and $4,000 (2nd) |
| "Best of" categories | $3,000 each: **Best iOS**, **Best Android**, **Best Web/Chrome** |
| Total prize pool | $30,000 |

**The challenge.** *"On-device models are fast, private and free to run, but they aren't on every
device. #BuildHybridAI challenges you to build apps that use both. Using the Firebase AI Logic
Hybrid Inference SDK, your app runs prompts on-device when a local model is available and falls
back to the cloud when it isn't."*

Build for at least one platform — **Web (Chrome) or Android with Gemini Nano 4**, or iOS with
Apple Foundation Models — all through Firebase AI Logic. Apps that run across multiple platforms
are given strong consideration for the Grand Prize; an outstanding single-platform app can still
win.

**Required tech.** Firebase AI Logic, called at runtime. Text inference is free within usage
limits; no purchase is required.

**Submission requirements** (rules §6):

1. Project built with the required tools, on at least one selected platform.
2. A text description covering **how Firebase AI Logic is used**, a **summary of features**, and
   the **value proposition**.
3. A **public code repository** on GitHub or GitLab with an **open-source license** detectable at
   the top of the repo page (Apache is preferred), containing all source, assets and instructions
   needed to run it — and **demonstrating Firebase AI Logic at runtime in the code** (imported and
   actually called, not merely named in the README).
4. A **demonstration video**, ≤ 3 minutes, uploaded publicly to YouTube, in English (or with
   English subtitles), showing the project functioning on the platform it was built for.
5. A **URL to the project** for judging and testing (hosted is "highly encouraged").
6. Must not include production API keys, live Google Cloud secrets, confidential commercial data,
   or PII in the repository, submission form, or testing instructions.
7. If the app existed before the submission period, it must have been **significantly updated**
   during it, with a summary of what was built during the period.

**Judging.** Stage One is a pass/fail viability check. Stage Two scores four **equally weighted**
criteria from 1–5:

1. **Technological Implementation** — how well is it built, and how effectively does it use
   Firebase AI Logic hybrid inference?
2. **Design** — a complete, coherent product experience, not just a technical proof of concept.
3. **Potential Impact** — a credible, specific case for solving a real problem for a real audience.
4. **Quality of the Idea** — a creative, non-obvious use of Firebase AI Logic, with genuine
   understanding of the problem space.

Section 6 of this document maps each of these to evidence.

---

## 2. Project text for the Devpost form

### Inspiration

Every "describe an app and get an app" tool we tried had the same catch: the app it builds is a
thin client for someone else's server. Your journal entries, your mood notes, your half-finished
message drafts all leave the device, get billed per request, and the app stops working the moment
you lose signal. That is exactly backwards for the small private tools people actually want —
journals, habit trackers, expense notes, health logs.

Meanwhile the model is already on the phone. Gemini Nano 4 runs on-device, costs nothing per
request, and works in airplane mode. The catch is that it isn't on *every* device, and it is
small — it can't be trusted to write an entire working app from scratch.

**von mini** is our answer: a one-sentence app builder where the apps it builds run their AI on
your device by default, keep their data in device-local storage, and keep working offline — with
the cloud stepping in only where it genuinely adds something, and always saying so.

### What it does

You type or say one sentence — *"a journal that tags my mood"*, *"rewrite my messages in a
friendlier tone"*, *"a chess game"* — and von mini builds a working app in seconds, then writes a
full custom version of it as code. The app appears in a live preview while it is being built, is
immediately usable, and is saved on your device.

- **Build.** The prompt goes through Firebase AI Logic hybrid inference. Online it is
  `PREFER_IN_CLOUD` (Gemini designs the app, Nano is the fallback); in 🔒 Private mode or with no
  network it is `ONLY_ON_DEVICE` and Gemini Nano designs it on the phone.
- **Then write it as real code.** Online, the app's design becomes the plan for a full
  single-file HTML app or game, written by a stronger Gemini model in the cloud: a board game with
  its rules, an endless runner, a timer, a quiz. You watch it happen step by step (reading,
  planning, writing the code, with a live clock and line count), and can stop it at any time. It
  runs in a sandbox whose `vonmini` bridge routes its AI through Firebase AI Logic **on-device**
  and keeps its data on the phone, so even cloud-written apps stay private and free to run.
- **Use.** The built app's own AI features (summarize this entry, suggest a mood tag, rewrite this
  message) run `PREFER_ON_DEVICE`. Entries are saved to device-local storage. Everything keeps
  working in airplane mode.
- **Edit.** This is where we spent most of our effort. You can change a built app three ways, all
  of them instant:
  - **Tap a block in the preview** to select it, then edit its text, label, placeholder or
    options in a docked inspector — or pick a new block type.
  - **Quick-edit chips** ("Rename app", "Add a field", "Change accent", "Add a summary button")
    for the changes people ask for most.
  - **Type a change in words** ("add a field for how much sleep I got"). The model patches the
    existing app spec rather than regenerating it, so the app keeps its identity, its layout and
    its saved data.
  Every change produces a **plain-words summary of what changed** and a **version history** where
  any earlier version can be restored with one tap. All of this works offline on Nano.
  Apps written as code are changed in words too: Gemini returns small search-and-replace patches,
  so only the lines that need it change. The chat remembers the conversation (*"no, the legs too"*),
  shows every step, and says "done" only once the app really has changed. If a code app throws
  errors, freezes or runs out of memory while you use it, von mini sends what happened back to
  Gemini and fixes it by itself.
- **Talk to it.** Voice is a cascade of three on-device steps: speech-to-text (the platform
  recognizer, kept on the device), Gemini Nano through Firebase AI Logic (streamed), and
  text-to-speech with the device's own voice, a sentence at a time while Nano is still writing.
  Say *"make me an app to help me practice tough interview questions"* and you get an app with a
  spoken mock interview: it asks a hard question, you answer out loud, it gives feedback and asks
  the next one — in airplane mode. Every text field takes dictation, and you can build and edit
  apps by voice too.
- **Nine ready-made apps** ship with it (Interview Coach, Mood Journal, Tone Fixer, Meeting Notes,
  Flashcards, Habit Tracker, Expense Notes, Recipe Scaler, Workout Log) so you can see the whole
  thing work before you build anything, plus an **Arcade** of eight built-in games with lives,
  levels and a high-score table, all offline.
- **Chat.** A Chat tab for talking to Gemini about anything, typed or spoken, on-device first.
- **Share it.** One tap publishes an app's design (never your entries) as a link or QR code;
  whoever opens it adds a copy that runs its AI on *their* device.
- **Keeps going.** Builds and edits keep running when you switch apps (a quiet "Building your
  app…" notification), notify you when they finish, and can be stopped at any time.

Every AI answer in the product carries a **📱 On-device** or **☁️ Cloud** badge, and the status
bar tells you which Nano build is loaded — so the hybrid behaviour is something you can see, not
something you have to take on faith.

### How we built it

**Firebase AI Logic hybrid inference is the architecture, not a feature.** A small router
([`src/ai/hybrid.ts`](src/ai/hybrid.ts)) picks an `InferenceMode` per task from connectivity and
the user's privacy setting, and every call reports back its `InferenceSource`, which the UI
surfaces:

| Task | Online | Offline / 🔒 Private |
|---|---|---|
| Design an app (its blocks plan) | `PREFER_IN_CLOUD` | `ONLY_ON_DEVICE` |
| Write the app or game as code | `ONLY_IN_CLOUD` (stronger `html_model`) | unavailable; the blocks version works on its own |
| Change an app (chat edit) | `PREFER_ON_DEVICE`; code changes `ONLY_IN_CLOUD` | `ONLY_ON_DEVICE` |
| AI features inside a built app, code apps included | `PREFER_ON_DEVICE` | `ONLY_ON_DEVICE` |
| Chat tab and spoken conversations | `PREFER_ON_DEVICE` | `ONLY_ON_DEVICE` |

Each app can pin its own AI to Auto, On-device or Cloud, and on a phone with no usable Nano,
requests go straight to the cloud instead of waiting on an on-device path that can't run.

**Two platforms, one SDK.**

- **Android:** an Expo native module ([`modules/nano-bridge`](modules/nano-bridge)) wraps the
  Firebase AI Logic Android SDK (`com.google.firebase:firebase-ai` +
  `firebase-ai-ondevice`) and passes `OnDeviceConfig(InferenceMode)` into every request.
  On-device requests run on **Gemini Nano 4** through AICore. Responses stream back to JS as
  events, bridged into an async iterator.
- **Web (Chrome):** [`src/ai/engine.web.ts`](src/ai/engine.web.ts) uses the Firebase JS SDK's
  `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })`, with on-device requests
  served by Chrome's built-in Gemini Nano. The model is warmed up via `initializeDeviceModel()`
  on first interaction, and streamed with `generateContentStream`.
- Both share the same router, prompts, validators and UI. The engine is selected at runtime
  ([`src/ai/engineSelect.ts`](src/ai/engineSelect.ts)).

**The rest of Firebase, where it earns its place.**

- **App Check** on every AI request (Play Integrity on Android, reCAPTCHA Enterprise on web).
- **Remote Config** turns the hybrid strategy into something you can operate: switch the cloud
  model (with a fallback model when its quota runs out) or the model that writes code apps, turn
  code apps off, move app design from `PREFER_IN_CLOUD` to `PREFER_ON_DEVICE` (to cut cloud cost, say),
  add app-design rules, or switch off voice input or sharing — from the console, no release.
  Bundled defaults keep it identical offline. On Android it runs in the native SDK, because the
  JS SDK needs IndexedDB.
- **Authentication + Cloud Firestore** power one opt-in feature: **sharing an app**. Anonymous
  sign-in gives the shared design an owner; Firestore stores the design only — never entries,
  chats or custom HTML — under rules that allow opening by link but not listing, and only the
  owner can change it. The person who opens the link runs the app's AI on their own device, so
  sharing spreads apps without spreading anyone's data.

**We target Gemini Nano 4 explicitly.** The Nano build is a runtime choice — `nano-v4-full`
(`OnDeviceModelOption.PREVIEW`), `nano-v4-fast` (`PREVIEW_FAST`), or the older `STABLE` — settable
from Settings and persisted ([`src/ai/deviceModel.ts`](src/ai/deviceModel.ts)), and the app
reports which one the runtime actually loaded instead of claiming a model is ready when it isn't.

**A blocks plan first, then real code.** Gemini Nano is small. It is unreliable at writing whole
working HTML/JS apps and very good at structured output. So every app starts as an **app spec** — a
short JSON description of a screen assembled from prebuilt blocks ([`src/spec/types.ts`](src/spec/types.ts)).
The spec is validated and repaired before it is ever rendered ([`src/spec/validate.ts`](src/spec/validate.ts)),
rendered by native building blocks ([`src/runtime/SpecRenderer.tsx`](src/runtime/SpecRenderer.tsx)),
and diffed in plain words ([`src/spec/diff.ts`](src/spec/diff.ts)). This is what makes *offline,
on-device* app building dependable rather than a demo that works once. Online, the same spec is the
plan the cloud model follows when it writes the full app as code, so the two versions agree, and
the blocks version is always there to fall back on.

**Edits are patches, not regenerations.** The same spec representation means an edit is a
structured diff against a known schema, applied by [`src/spec/edit.ts`](src/spec/edit.ts), rather
than a fresh generation. The user's app keeps its name, layout and saved entries; the change is
described in words; and the previous spec is snapshotted so it can be undone. Pure functions
handle the deterministic edits (rename, add a field, reorder, restyle) so they are instant and
work offline; the model is reserved for changes that are genuinely expressed in words.

**App Check.** Every cloud request goes through App Check: Play Integrity in Android release
builds (so only the genuine signed APK on a real phone can call Gemini; a copied API key alone is
rejected), the debug provider in development builds, and reCAPTCHA Enterprise or a debug token on
web. Offline and Private modes never touch the cloud, so they need no App Check at all.

### Challenges we ran into

- **Big apps, real phones.** Writing a whole game as code is a long answer. We hit every way it can
  fail: the output limit (now continued from where it stopped), an answer that thinks for so long
  nothing is written (retried on a lighter model), and connections that drop (resumed without
  limit, with Stop always available). One crash came from the Android bridge sending the *whole
  file so far* with every streamed piece: for a big app that was hundreds of growing copies, and
  they ran the app out of memory. It now sends only what's new, batched. Another came from
  stopping and restarting the background service between two jobs, which Android punishes with a
  crash; it now stays up a few seconds between jobs. A native crash recorder now keeps the stack
  trace and the next launch says what happened, so these stopped being guesses.
- **Edits that don't rewrite everything.** Rewriting the whole file for "make the frog white" was
  slow and risked breaking what worked. Code edits are now search-and-replace patches, matched
  exactly or ignoring indentation, with a full rewrite only when a patch can't apply.

- **Making a small model dependable.** Our first attempt asked Gemini Nano for HTML. It produced
  something plausible and broken almost every time. Moving to a validated JSON spec — plus
  `responseConstraint` structured output and a repair pass — turned "usually works" into "works".
- **Making edits feel instant.** Regenerating the app on every tweak lost the user's data, changed
  the layout unexpectedly, and took seconds. Splitting edits into deterministic spec patches
  (instant, offline) and model-driven patches (only for natural-language changes) fixed both the
  speed and the trust problem.
- **A model that isn't there yet.** Chrome can expose the Prompt API while the model is still
  downloading. We had a bug where the UI showed "On-device AI unavailable" next to "Loaded:
  Gemini Nano" — because the status banner and the actual request path were reading different
  engines. Both now read the same engine and only report a model name once `availability()` says
  it is usable.
- **Verifying against reality.** We stopped trusting our memory of the APIs: the Android side was
  checked with `javap` against the pinned AAR (`firebase-ai` 18.1.0 / `firebase-ai-ondevice`
  16.0.0-beta07), and the web UI was driven in a real Chromium with a screenshot harness, which is
  how we found a nested-`<button>` React error, a gradient that put white text on a pale stop, and
  an inspector panel that rendered below the fold.

### Accomplishments we're proud of

- A builder that **builds apps offline, on the device, and they work** — nine of them ship ready
  to use — and, online, writes full apps and games as code whose AI still runs on the device.
- Edits, builds and repairs that show every step, can always be stopped, survive switching apps,
  and fix the app by themselves when it breaks while running.
- An editing experience that is genuinely better than regenerating: tap-to-select blocks,
  quick-edit chips, natural-language patches, a "what changed" summary after every change, and a
  restorable version history — all offline.
- Two platforms on one hybrid SDK, with the inference route **visible** in the UI on every
  response.
- A preview that stays fast as data grows: the render time for a saved-entry list is flat from 0
  to 2,000 entries (715 ms → 757 ms), because the list renders a 25-entry window.

### What we learned

- On-device is not "the cheap version of cloud" — it is a different contract with the user. Once
  the model runs on the device, offline and privacy stop being features you add and become
  defaults you have to design around.
- Constraining the model's output is a product decision, not just an engineering one. The JSON
  spec is why the offline path is trustworthy.
- A hybrid app needs to be honest about which half answered. Showing the inference source on every
  response changed how we designed the whole product.

### What's next

- **iOS.** The router is already platform-agnostic; the missing piece is a Swift bridge to Apple
  Foundation Models through Firebase AI Logic, which would make this a three-platform hybrid app.
- **Chat that becomes an app**: turn a Chat-tab conversation into an app.
- **More block types** (charts, timers, photo attachments) and per-app prompt tuning so Nano gets
  even more reliable on longer specs.
- **On-device embeddings** to let a user search everything they've written across their apps,
  without any of it leaving the phone.

### Built with

`firebase-ai` · `firebase-ai-ondevice` · Firebase AI Logic (hybrid inference) · Gemini Nano 4
(`nano-v4-full` / `nano-v4-fast`) · Gemini (cloud) · Chrome built-in AI (Prompt API) · Expo SDK 58
· React Native 0.88 · React 19 · TypeScript · Expo Router · AsyncStorage · App Check · Remote
Config · Firebase Authentication · Cloud Firestore · Android AICore · Kotlin (Expo Modules API) ·
react-native-webview · EAS Build and EAS Update

---

## 3. Demo video — script and shot list

**Target length 2:50.** Everything is shot on a phone-sized Android device or Chrome; the
recording must show the app actually working.

| # | Time | Shot | What is said |
|---|---|---|---|
| 1 | 0:00–0:12 | Home screen, phone. | "This is von mini. You describe a small app in one sentence and it builds one — and the apps it builds run their AI on your phone, not on a server." |
| 2 | 0:12–0:30 | Type *"a journal that tags my mood"*, tap **Build app**. Hold on the live build panel as steps tick through, then the finished app. | "One sentence. It's designing the app through Firebase AI Logic hybrid inference — online it asks Gemini, and the app it hands back runs its own AI on-device with Gemini Nano." |
| 3 | 0:30–0:50 | Type an entry, tap the ✨ mood-tag button, point at the **📱 On-device** badge, tap **Save**, open History. | "Every answer tells you which half answered — 📱 on-device or ☁️ cloud. The entry is saved on the device. Nothing has left the phone." |
| 4 | 0:50–1:10 | Turn on airplane mode (or 🔒 Private). Go home, type *"a habit tracker for drinking water"*, build it. | "Now the same thing with no network at all. Gemini Nano designs the app on the phone. This is the part that usually doesn't exist — an app builder that works in airplane mode." |
| 5 | 1:10–1:35 | Open the journal. **Tap a block** in the preview, edit its label in the docked inspector, close. Then tap a quick-edit chip. Show the **"What changed"** card. | "Editing is where we spent most of our time. Tap any block to select it and edit it directly — no regeneration, no waiting, and your entries stay put." |
| 6 | 1:35–1:55 | Type *"add a field for how much sleep I got"* in the chat tab. Show the streaming reply, the patched preview, and the change summary. Then open **History** and restore the previous version. | "Or just say what you want. The model patches the app's spec instead of rebuilding it, so it keeps its identity. Every change is summarised in plain words, and every version is one tap away." |
| 7 | 1:55–2:15 | (Recorded earlier, online.) Type *"a chess game"*. The blocks version appears, then the steps tick through *Writing the code* with a live line count, and the full game opens. Make a move; then in its chat say *"make the pieces blue"*. | "Online, the design becomes the plan for a full app written as code by Gemini in the cloud — a whole game — and its AI still runs on the phone. Changes are small patches, not rewrites." |
| 8 | 2:15–2:50 | Still in airplane mode: tap the home mic and say *"make me an app to help me practice tough interview questions"*. In the built app, tap the big mic, answer the interviewer out loud, let it reply and ask the next question. End on the home screen. | "And you can just talk to it. Speech-to-text, Gemini Nano and the voice are all on the phone, so this mock interview works with no network at all — and everything you build is yours, on your device, and free to run. That's von mini." |

**Recording notes**

- Shot 7 needs the network: record it before turning airplane mode on, and place it after shot 6
  in the edit. If time is tight, drop shot 3's History visit.
- Record the Android device for shots 1–7 (it is the platform where Gemini Nano 4 is fully
  supported); a Chrome capture of the same flows is a fine substitute if no Nano-capable device is
  available, and the on-device badge still applies.
- Turn airplane mode on *before* shot 4 and leave it on for shots 4–8 so the offline claim is
  visibly true on camera.
- Keep the ✨ AI buttons and the inference badge in frame — they are the evidence for the
  technological-implementation criterion.
- Do not show `.env.local`, `google-services.json`, the Firebase console config, or any App Check
  debug token on camera.

---

## 4. Testing instructions for judges

### Fastest path — install the Android app

Download **von-mini.apk** from the [latest release](https://github.com/JorgeOchoaReyes/von_mini/releases/latest)
and install it. On a Gemini Nano phone (recent Pixel or Galaxy S) on-device AI works right away;
the **Arcade** and the nine ready-made apps work on any phone, offline.

Cloud features (building online, apps written as code) work on any phone too: the APK is a
release build that attests with App Check's Play Integrity provider, so there is no token to
register and nothing to ask us for. Phones without Gemini Nano build their apps in the cloud.
Play Integrity needs Google Play services, so emulators, rooted phones and phones without Google
services can't use the cloud path; on those, the Arcade, the ready-made apps and Private mode still
work.

### Run it in a browser

No account, no key, no cloud project needed. The build supports an on-device-only offline mode
that never calls the cloud, so nothing has to be configured to try the whole product.

```bash
git clone https://github.com/JorgeOchoaReyes/von_mini.git
cd von_mini
npm install
cp .env.example .env.local          # then set EXPO_PUBLIC_ON_DEVICE_ONLY=true
npm run web
```

Then, in **desktop Chrome**:

1. Home → open a ready-made app (Mood Journal) → type an entry → tap the ✨ button → **Save** →
   check **History**.
2. Home → type *"a habit tracker for drinking water"* → **Build app**. Watch the live build panel.
3. Open the app you just built. Tap a block in the preview to edit it; try a quick-edit chip; then
   use the chat tab to say *"add a field for the date"*.
4. Open the **History** tab and restore the first version.

**To see real on-device inference on web**, use desktop Chrome with built-in AI enabled
(`chrome://on-device-internals`) and pick **Gemini Nano 4** in Settings. If the browser has no
on-device model, the app says so plainly instead of silently pretending — and the flows above
still work end-to-end.

**A dev-only mock engine.** Setting `EXPO_PUBLIC_MOCK_ENGINE=true` in `.env.local` routes
generation through a local canned engine that never touches the network. It exists so the
build/edit/undo flows can be demonstrated and screenshotted on machines without a Nano-capable
device. It is off by default and cannot run in a release build (`__DEV__` guard in
`src/ai/mockEngine.ts`). Use it only if you cannot run the real path.

### Android

The native module needs a development build (Expo Go cannot load it):

```bash
npm run android          # requires JDK 17+, Android SDK, and google-services.json
```

Or download the APK from the latest release (above), or build your own on EAS (no local SDK
needed): `npm run build:apk` produces an installable APK on the `preview` update channel, and JavaScript fixes reach it over the air with
`npm run update:preview`. See "Android builds (APK) and over-the-air updates" in [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

On a Nano-capable device (recent Pixel/Galaxy S), the on-device path runs on Gemini Nano 4 through
AICore. On other devices it falls back to the cloud.

### Cloud path

The released APK talks to our Firebase project, which has **AI Logic** enabled and **App Check**
enforced with Play Integrity, so the cloud half works on a judge's phone as installed. If you build
from source against your own Firebase project instead, configure App Check as described in the
[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) (reCAPTCHA Enterprise for web, Play Integrity for Android release builds, debug tokens for
development builds). When App Check does refuse a request (an emulator, a rooted phone, an
unregistered dev build), the app says so plainly instead of pretending, keeps working on-device,
and 🔒 Private mode guarantees the cloud is never used.

---

## 5. What we built during the submission period

**von mini is a new project, not an existing one.** Its first commit is dated 2026-11-22, inside
the submission window (Nov 11–30, 2026); `git log --reverse` shows the whole history and every
commit falls in that window. It was started from the standard `create-expo-app` blank TypeScript
template, whose LICENSE we replaced with Apache-2.0. There is no pre-existing app to disclose.

Built during the period, in order:

- **The core.** Prompt → Firebase AI Logic hybrid inference → validated JSON app spec → native
  renderer, on Android (Kotlin Expo module over `firebase-ai` / `firebase-ai-ondevice`) and web
  (`firebase/ai`), plus offline `ONLY_ON_DEVICE` mode and per-app chat.
- **A new product surface.** Prompt-first home with suggestion chips and a ready-made app gallery;
  a two-pane builder (chat + live preview, stacked tabs on phones); a settings screen that reports
  on-device status and lets you choose the Nano build; a design system (tokens, light and dark,
  type scale, gradients, haptics, accessible touch targets) and a motion layer.
- **The editing experience.** `src/spec/edit.ts` (deterministic spec patches), tap-to-select
  blocks with a docked inspector (`src/runtime/SpecEditor.tsx`), quick-edit chips,
  natural-language edits that patch instead of regenerate, `describeChanges` summaries after every
  change, and a restorable version history (`src/chat/HistoryPanel.tsx`,
  `pushVersion`/`restoreVersion`).
- **Gemini Nano 4.** Runtime model selection (`src/ai/deviceModel.ts`), model warm-up, streaming
  on both platforms, and honest status reporting.
- **Nine ready-made offline apps** (`src/spec/starters.ts`).
- **Apps and games written as code** from the blocks plan by a stronger cloud model, streamed with
  live steps, continued past the output limit, edited by search-and-replace patches with the recent
  chat as context, and repaired by themselves when they throw errors, freeze or run out of memory
  (`src/ai/hybrid.ts`, `src/chat/customJobs.ts`, `src/runtime/HtmlRunner.tsx`).
- **Arcade** (eight native games with a high-score table, `src/games/`), a **Chat** tab, QR
  sharing and scanning, reminders, per-app AI location, and a model picker in Settings.
- **Reliability:** a foreground service so work survives switching apps, Stop on every build and
  edit, a native crash recorder with a note on the next launch, and memory-safe streaming.
- **Releases:** EAS Build APKs published as GitHub Releases, and EAS Update for over-the-air
  JavaScript fixes, driven by GitHub Actions.
- **Voice.** An on-device speech-to-text → Gemini Nano → text-to-speech cascade (`src/voice/`):
  a `voice` block for spoken conversations (hands-free, sentence-by-sentence speech while Nano
  streams), dictation on every field, building and editing by voice, and `vonmini.listen / speak /
  converse` for custom HTML apps.
- **Performance work** with measured before/after numbers (section 6).

Every change landed on `master` through a pull request; the merged pull requests and `git log`
are the record.

---

## 6. Checklist: rules and criteria → evidence

### Submission requirements

| Requirement (rules §6) | Where |
|---|---|
| Built with the required tools; Firebase AI Logic called at runtime | `src/ai/engine.web.ts` (`getAI`, `getGenerativeModel`, `InferenceMode`), `modules/nano-bridge/android/src/main/java/expo/modules/nanobridge/NanoBridgeModule.kt` (`com.google.firebase.ai`) — both are the app's real request path, not a README mention |
| Text description: how Firebase AI Logic is used, features, value proposition | §2 of this file; "How it uses Firebase AI Logic" in `README.md`, with details in `docs/HOW-IT-WORKS.md` |
| Public repo, open-source license detectable at the top | Public; `LICENSE` (Apache-2.0) is detected by GitHub and shown in the About section |
| Repo contains everything needed to run it, with instructions | `README.md` → Build it yourself, with the full steps in `docs/DEVELOPMENT.md`; `.env.example`; `package.json` scripts |
| Demonstration video ≤ 3 min, public on YouTube, English | §3 script (2:50 target). **Human step:** record, upload, paste the link into the Devpost form |
| URL to the project for judging and testing | The Android APK on the [latest release](https://github.com/JorgeOchoaReyes/von_mini/releases/latest). For a web URL, **human step:** `npm run deploy:web` builds the web app and deploys it to Firebase Hosting (see "Hosting" below); paste the hosted URL into the form |
| No production keys, secrets, or PII in the repo/form/instructions | `.env.local` and `google-services.json` are git-ignored and never committed (verified with `git check-ignore`); no key values appear in any doc, screenshot, or the PR |
| New project: everything built during the period | §5; first commit 2026-11-22, every commit inside the submission window |
| Encouraged Firebase products (App Check, Remote Config, Firestore, Authentication) | All four are used: App Check on every AI request; Remote Config tunes model, routing, prompts and kill switches (`src/remote/`); anonymous Auth + Firestore power opt-in app sharing (`src/share/share.ts`, `firestore.rules`, tested against the Firestore emulator) |
| Platform selected | Web (Chrome) **and** Android — both implemented |

### Judging criteria

| Criterion | Evidence |
|---|---|
| **Technological Implementation** — how well built, how effectively it uses hybrid inference | Explicit `InferenceMode` routing per task (`src/ai/hybrid.ts`); `InferenceSource` reported and shown as a badge on every response; two platforms behind one router (`engineSelect.ts`, `modules/nano-bridge`); Gemini Nano 4 selectable at runtime with warm-up and streaming; JSON-spec approach with validation/repair (`src/spec/validate.ts`) so a small model is dependable; `npx tsc --noEmit`, `npx expo lint` and `npx expo-doctor` (20/20) all clean |
| **Design** — a complete, coherent product experience | Prompt-first home, live build progress, two-pane builder, tap-to-edit inspector, change summaries, version history, settings, dark mode, design tokens (`src/ui/theme.ts`), motion (`src/ui/motion.tsx`), haptics; screenshots in `docs/screenshots/`; nine apps that work the moment you open them |
| **Potential Impact** — credible case for a real audience | The apps people most want help with (journals, health notes, money, private messages) are exactly the ones that cannot go to a server. von mini makes the private, free, offline version the default: no per-request cost, no account, works in airplane mode. Nine ready-made apps make the case concrete, and voice practice (interviews, hard conversations) is something people would never want to send to a server. |
| **Quality of the Idea** — creative, non-obvious, real understanding | An app *builder* whose built apps inherit the hybrid contract — and whose editing model treats a change as a diff against a validated spec rather than a regeneration, so privacy, data and layout survive the edit. The on-device constraint is used as a design tool (structured output, deterministic patches) rather than hidden. |

### Verification run for this submission

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx expo lint` | clean |
| `npx expo-doctor` | 20/20 checks passed |
| `npm run export:web` | succeeds; static build in `dist/` |
| Web flows in real Chromium | build, edit (tap / chip / chat), change summary, history + restore, settings, dark mode — screenshotted |
| Android build | Built on EAS Build by GitHub Actions and installed on a real phone; the latest is published as a GitHub Release. Every native change is built before it is merged. |
| Unit tests | `npm test`: engine safety nets, game logic, starter apps and the code-edit brief (114 tests) |

### Performance (measured, before → after)

Measured on the submission machine (4 vCPU, Chromium, static web export; median of warm runs).
Method: `npm run export:web` + a local static server; startup via a Playwright-over-CDP harness;
bundle sizes raw / gzip-9 of the initial payload.

| Metric | Before | After | Note |
|---|---|---|---|
| Initial bundle (raw / gzip) | 1408 KB / 364 KB | 1444 KB / 375 KB | +3% — the new UI and editing layer cost ~11 KB gzip |
| Builder route chunk | 26 KB | 55 KB | code-split, fetched lazily on navigation |
| Time to interactive (warm) | 149 ms | 165 ms | +16 ms, tracking the bundle |
| First contentful paint (warm) | 120 ms | 128 ms | +8 ms |
| Build flow: first pipeline step visible | — | 50 ms | progressive steps, not a spinner |
| Build flow: app preview visible | — | 147 ms | |
| Preview render, 0 → 2,000 saved entries | — | 715 ms → 757 ms | flat: the list renders a 25-entry window |

The bundle grew. We are reporting it rather than hiding it: the added weight buys the editing
experience, the design system, and the animation layer, and the interaction metrics that users
feel (first step visible in 50 ms, a preview in 147 ms, an edit applied in a frame) improved
because work was moved off the critical path — lazy routes, memoized list rows, a windowed
history, smaller prompts and fewer validate/repair retries for Nano.

### Hosting the web build (human step)

`npm run deploy:web` exports a fully static site to `dist/`, prepares it for Firebase Hosting
(`scripts/prepare-hosting.mjs` moves the fonts out of a `node_modules` folder Hosting would skip)
and deploys it with `firebase deploy --only hosting`, using the cache headers in `firebase.json`.
`npm run export:web` builds the same files for any other static host.

It needs `firebase login` with access to the project, so it is a one-command step for whoever
submits. **Set `EXPO_PUBLIC_ON_DEVICE_ONLY=true` in `.env.local` before deploying** —
the config is baked in at build time, and that setting makes the hosted build run entirely
on-device with no Firebase project required, which is the easiest thing for a judge to test.
