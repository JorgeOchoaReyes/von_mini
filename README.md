<p align="center">
  <img src="assets/logo.png" width="112" alt="von mini logo" />
</p>

<h1 align="center">von mini</h1>

<p align="center">
  <b>Build private AI apps in one sentence. They run on your phone, and keep working offline.</b>
</p>

<p align="center">
  <a href="https://github.com/JorgeOchoaReyes/von_mini/releases/latest/download/von-mini.apk"><b>⬇ Download the Android app (APK)</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/JorgeOchoaReyes/von_mini/releases">All releases</a>
  &nbsp;·&nbsp;
  <a href="SUBMISSION.md">#BuildHybridAI 2026 submission</a>
</p>

<p align="center">
  <a href="https://github.com/JorgeOchoaReyes/von_mini/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/JorgeOchoaReyes/von_mini/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/JorgeOchoaReyes/von_mini/actions/workflows/eas.yml"><img alt="EAS" src="https://github.com/JorgeOchoaReyes/von_mini/actions/workflows/eas.yml/badge.svg" /></a>
  <a href="https://github.com/JorgeOchoaReyes/von_mini/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/JorgeOchoaReyes/von_mini?label=release" /></a>
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-blue" /></a>
</p>

Say or type what you need ("a calorie tracker that reminds me to log meals", "help me practice tough interview questions out loud", "a chess game"), and von mini builds a working app in seconds, then writes a full custom version of it, games included. The apps it builds run their AI **on your device with Gemini Nano**, keep everything **in your device's local storage**, and keep working **in airplane mode**.

It's built on **Firebase AI Logic hybrid inference**: Gemini in the cloud when it adds quality, Gemini Nano on the device whenever privacy, cost or connectivity matter, and an automatic switch between them when one isn't available.

| Say or type an idea | It builds as you watch | A working app, AI on-device |
|---|---|---|
| ![Home screen](docs/screenshots/home-light.png) | ![Building an app](docs/screenshots/building.png) | ![A generated calorie tracker](docs/screenshots/app.png) |

| Daily reminders | Spoken mock interviews | Edit by chat, in speech balloons |
|---|---|---|
| ![Reminders block](docs/screenshots/reminders.png) | ![Voice chat block](docs/screenshots/voice.png) | ![Edit chat](docs/screenshots/edit-chat.png) |

| Night comic (dark mode) | Edit chat, dark | Settings: appearance and on-device status |
|---|---|---|
| ![Home in dark mode](docs/screenshots/home-dark.png) | ![Edit chat in dark mode](docs/screenshots/edit-chat-dark.png) | ![Settings](docs/screenshots/settings-dark.png) |

### The Arcade

Eight built-in games with lives, levels and a high-score table. They work offline from the first launch, and games you build show up next to them.

| Block Drop | Apple Snake | Star Patrol | Lane Dash |
|---|---|---|---|
| ![Block Drop](docs/screenshots/arcade-blocks.png) | ![Apple Snake](docs/screenshots/arcade-snake.png) | ![Star Patrol](docs/screenshots/arcade-shooter.png) | ![Lane Dash](docs/screenshots/arcade-dash.png) |

| Sky Hop | Brick Bash | Fruit Fall | Hamster Bop |
|---|---|---|---|
| ![Sky Hop](docs/screenshots/arcade-hop.png) | ![Brick Bash](docs/screenshots/arcade-bricks.png) | ![Fruit Fall](docs/screenshots/arcade-catch.png) | ![Hamster Bop](docs/screenshots/arcade-bop.png) |

<p align="center"><img src="docs/screenshots/arcade.png" width="280" alt="The Arcade tab: your games, then the built-in ones" /></p>

## What you can do

| | |
|---|---|
| 🪄 **Build an app from a sentence** | Typed or spoken. Gemini designs it in the cloud, or Gemini Nano on the phone when you're offline, the cloud is busy, or private mode is on. A working version from ready-made blocks appears in seconds. |
| 🧩 **Real apps and games, written as code** | Online, Gemini then writes the full app or game as one HTML file (a board game, an endless runner, a timer with its own rules), shown step by step with a live clock and line count. It runs sandboxed, and its own AI still runs on the device. |
| 🕹️ **Arcade** | Eight built-in games (falling blocks, snake, a space shooter and more) with lives, levels and a high-score table. They work offline from the first launch. |
| 💬 **Chat** | A Chat tab for talking to Gemini about anything, typed or spoken, saved on the device. |
| 🎙️ **Talk to it** | The mic in the bottom bar works from anywhere: name an app to open it, or describe one to build it. Apps can hold spoken conversations (mock interviews, language practice) through speech-to-text → Gemini Nano → text-to-speech, all on the device. |
| 🔔 **Reminders** | Apps can schedule daily notifications ("Log what you ate" at 8:00, 13:00 and 19:00). They're local notifications, so they work offline and nothing goes to a server. You also get a notification when a build finishes while you're in another app. |
| ✏️ **Edit three ways** | Tap any block to change it, use a quick-edit chip, or describe the change in the app's chat. Code apps are patched in place (only the lines that change), the chat remembers the conversation, and every change gets a plain-words summary and a restorable version. |
| ⏹️ **Never stuck** | Builds and edits keep going when you switch apps, show every step, and can be stopped at any time. If a code app breaks while it runs, von mini sends the error back to Gemini and fixes it by itself. |
| 🔗 **Share** | Opt in to share an app's *design* (never your entries) as a link or QR code. Whoever opens it runs its AI on their own device. |
| 📦 **Nine ready-made apps** | Interview Coach, Mood Journal, Habit Tracker and more, on their own shelf next to the apps you make. |
| 💥 **A comic-book look** | Ink outlines, flat pop colours on newsprint, Ben-Day halftone dots, speech balloons for chat, caption boxes for hints, Bangers lettering. Light (paper) and dark ("night comic") themes; pick System, Light or Dark in Settings. |
| 🔒 **Local first** | Apps, entries, chats, versions and reminders live only on the device. Private mode keeps every AI request on the device too. |

## Install it

- **Android:** download [**von-mini.apk**](https://github.com/JorgeOchoaReyes/von_mini/releases/latest/download/von-mini.apk) from the [latest release](https://github.com/JorgeOchoaReyes/von_mini/releases/latest), open it, and allow installing from that source when Android asks. On a phone with Gemini Nano (recent Pixel or Galaxy S, for example) on-device AI downloads automatically on Wi-Fi; on other phones AI runs in the cloud. Updates to the app's JavaScript arrive over the air; check them in Settings > App updates.
- **Web:** run it locally (see [Setup](#setup)). Use desktop Chrome with built-in AI for on-device Gemini Nano.
### If something doesn't work

| You see | What it means | What to do |
|---|---|---|
| Settings says the phone **can't run Gemini Nano** | On-device AI needs a phone with Android's AICore (recent Pixel or Galaxy flagships, for example). An app can't install Nano on other phones. | Nothing: AI runs in the cloud and every feature still works. |
| Settings says Nano **isn't downloaded yet** | Your phone supports it; the model (a few GB) comes from AICore. | It downloads automatically on Wi-Fi, or tap **Download Gemini Nano**. |
| "This model is currently experiencing **high demand**" | Gemini in the cloud is overloaded. On a Nano phone, von mini switches to the device automatically. | Try again in a minute. The project owner can switch the cloud model in Remote Config (`cloud_model`). |
| Every **reply voice** in Settings sounds the same | Android plays its default voice when the chosen one isn't downloaded yet, or when another speech engine (e.g. Samsung's) ignores the choice. The app can't tell which voices are installed. | In Android Settings > **Text-to-speech output**, choose **Speech Services by Google**, then its gear > **Install voice data** > English and download it. Voices can also start working on their own once Android finishes downloading them. |

## Why

Most "AI app" tools send everything you type to a server, charge per request, and stop working without a connection. That rules them out for the things people most want help with: journals, health notes, private messages, money.

von mini flips the default:

- **Private by default:** what you type into your apps is processed by Gemini Nano on the device and stored locally. A 🔒 private mode guarantees nothing is sent to the cloud.
- **Free to use:** on-device inference has no per-request cost, so the apps you build cost nothing to run.
- **Works offline:** the builder itself can build apps with Gemini Nano when there is no network.

## How it uses Firebase AI Logic

Every AI call goes through Firebase AI Logic with an explicit **inference mode**, chosen per task by a small router ([`src/ai/hybrid.ts`](src/ai/hybrid.ts)):

| Task | Online | Offline / private mode |
|---|---|---|
| Design an app (its blocks plan) | `PREFER_IN_CLOUD`: Gemini designs it, Nano as fallback | `ONLY_ON_DEVICE`: Gemini Nano designs it |
| Write the app or game as code (HTML) | `ONLY_IN_CLOUD`, with a stronger model (`html_model`) | not available: the blocks version works on its own |
| Change an app (chat) | `PREFER_ON_DEVICE`; code changes `ONLY_IN_CLOUD` | `ONLY_ON_DEVICE` (blocks) |
| AI features inside your apps, code apps included | `PREFER_ON_DEVICE` | `ONLY_ON_DEVICE` |
| Chat tab and spoken conversations | `PREFER_ON_DEVICE` | `ONLY_ON_DEVICE` |

Each app can also pin its own AI features to **Auto**, **On-device** or **Cloud**. On a phone with
no usable Nano, requests go straight to `ONLY_IN_CLOUD`, so they never wait on an on-device path
that can't run.

Each response reports its `inferenceSource`, and the UI shows it with a 📱 On-device or ☁️ Cloud badge, so the hybrid behaviour is visible.

- **Android:** a local Expo native module ([`modules/nano-bridge`](modules/nano-bridge)) uses the Firebase AI Logic Android SDK (`firebase-ai` + `firebase-ai-ondevice`) with `OnDeviceConfig(InferenceMode)`. On-device requests run on Gemini Nano through AICore.
- **Web (Chrome):** [`src/ai/engine.web.ts`](src/ai/engine.web.ts) uses the Firebase JS SDK (`firebase/ai`) with `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })`. On-device requests run on Chrome's built-in Gemini Nano.
- **App Check** protects every request: Play Integrity in Android release builds (including the APK on GitHub Releases), the debug provider in Android debug builds, and reCAPTCHA Enterprise or a debug token on web.

### Other Firebase products

| Product | What it does in von mini | Where |
|---|---|---|
| **Remote Config** | Tunes the product from the console without a release: the cloud model (`cloud_model`, plus `cloud_model_fallback` when its quota runs out), the model that writes code apps (`html_model`), whether new apps also get a code version (`build_as_code`), whether new apps are designed `prefer_in_cloud` or `prefer_on_device` (`build_mode`), extra app-design rules (`spec_rules_extra`), and kill switches for voice input (`voice_input`) and sharing (`sharing`). Bundled defaults mean it behaves the same offline or before the first fetch; Settings shows whether live values are active, and **Settings > Models** lets one phone pick a faster or stronger model without changing everyone's. | Web: `firebase/remote-config`. Android: the native SDK in `modules/nano-bridge` (the JS SDK needs IndexedDB). [`src/remote/`](src/remote) |
| **Authentication** | Anonymous sign-in, the first time someone shares an app or uses cloud AI, so a shared design has an owner and the daily cloud allowance has someone to count against. No account, no email. | [`src/firebase/services.ts`](src/firebase/services.ts) |
| **Cloud Firestore** | Holds shared app designs (`shared/{id}`) and each person's cloud AI count for today (`usage/{uid}`: a number and a server timestamp), and nothing else: entries, chats and custom HTML never leave the device. The rules enforce the daily allowance (30 cloud requests per UTC day): a write may only add one, or restart at 1 on a new day, with the server's own time. Security rules let anyone open a design by its link but nobody list them, and only the owner can change or delete one; shape and size are validated. | [`firestore.rules`](firestore.rules), [`src/share/share.ts`](src/share/share.ts) |

**Sharing an app** (⋯ → *Share this app*) publishes its design and opens the share sheet. Whoever
opens the link sees what's inside and can **Add to my apps**; the copy's AI then runs on *their*
device. Links are `https://<your web host>/s/<id>` on the web (set `EXPO_PUBLIC_SHARE_BASE_URL`
to your hosted URL so links made on phones open in any browser) or `vonmini://s/<id>` on a phone.

### Two layers: a blocks plan, then real code

Gemini Nano is small: it is unreliable at writing whole HTML/JS apps, but good at **structured
output**. So every app starts as an **app spec**: a short JSON description of a screen built from
prebuilt blocks (inputs, choices, checklists, stats, charts, AI buttons, dice, games, voice, save,
history). See [`src/spec/types.ts`](src/spec/types.ts). The spec is validated and repaired before it
is rendered ([`src/spec/validate.ts`](src/spec/validate.ts)) by native blocks
([`src/runtime/SpecRenderer.tsx`](src/runtime/SpecRenderer.tsx)). This is what makes *offline,
on-device* app building dependable, and it's why a usable app appears in seconds.

Online, that spec becomes the plan for a **full app written as code**: Gemini in the cloud (a
stronger model, `html_model`) writes one self-contained HTML file with everything a great app or
game of that kind would have. Writing streams, so you see each step (reading, planning, writing the
code, with a live line count). If the answer hits the output limit, von mini asks Gemini to carry on
from where it stopped. The code runs in a sandbox (an Android WebView or a web iframe with
`sandbox="allow-scripts"`, and a Content Security Policy that blocks all network access) and can
reach only a tiny `vonmini` bridge ([`src/runtime/bridge.ts`](src/runtime/bridge.ts)):

```js
await vonmini.ai('Summarize: ...')     // runs PREFER_ON_DEVICE through Firebase AI Logic
await vonmini.store.set('key', value)  // device-local storage
await vonmini.store.get('key')
await vonmini.listen()                 // speech-to-text, on-device where supported
await vonmini.speak('Hello')           // text-to-speech with the device's own voice
await vonmini.converse(persona, turns) // one spoken AI turn: Nano replies, spoken as it streams
```

So even cloud-written apps keep their AI and their data on the device. Offline, or with
`build_as_code` off in Remote Config, apps stay as blocks.

## Voice: talk to your apps

Every app can be used by voice, and you can build and edit apps by voice. It is a **cascade** of
three on-device steps, so it keeps working in airplane mode:

1. **Speech-to-text.** The platform recognizer, asked to stay on the device: Android's
   `SpeechRecognizer` with `requiresOnDeviceRecognition` (through `expo-speech-recognition`), and
   Chrome's Web Speech API with `processLocally` where the browser supports it
   ([`src/voice/stt.ts`](src/voice/stt.ts), [`src/voice/stt.web.ts`](src/voice/stt.web.ts)).
2. **Gemini Nano** writes the reply through Firebase AI Logic (`PREFER_ON_DEVICE`, or
   `ONLY_ON_DEVICE` offline / in private mode), **streamed**
   ([`src/voice/cascade.ts`](src/voice/cascade.ts)).
3. **Text-to-speech** with the device's own voices (`expo-speech`; on the web a local voice is
   chosen explicitly). Each sentence is spoken **as soon as it is complete**, while Nano is still
   writing the rest, so a slow on-device model still answers quickly
   ([`src/voice/tts.ts`](src/voice/tts.ts)).

Where it shows up:

- **A `voice` block** in app specs: a spoken conversation with a role the app defines (e.g. *"a
  tough interviewer for a {role} job"*). Tap to talk, the AI answers out loud, hands-free mode
  listens again after each reply, and you can always type instead. The transcript is saved like
  any other field. Ask for *"an app to help me practice tough interview questions"* and you get
  one; **Interview Coach** ships ready-made.
- **A mic on every text field** of a generated app, for dictation.
- **Building and editing by voice:** the mic in the home prompt builds the app as soon as you stop
  talking, and a spoken message in the Edit chat gets a spoken reply.
- **Custom HTML apps** get `vonmini.listen / speak / converse`. The sandboxed iframe can't reach
  the microphone itself, so the host runs speech on its behalf.

If on-device recognition isn't available (older phones, or a browser without it), recognition uses
the platform's default recognizer when online, and offline the conversation falls back to typing;
replies are still spoken.

## Editing an app

Regenerating an app to change it is the wrong shape for this problem: it is slow, it loses the
entries you already saved, and it silently rearranges the layout you had learned. So a change to a
built app is a **patch against its spec**, not a new app. Three ways to make one, all of them
instant:

- **Tap a block in the preview** to select it and edit its label, placeholder, options or type in
  the docked inspector — or move and delete it ([`src/runtime/SpecEditor.tsx`](src/runtime/SpecEditor.tsx)).
- **Quick-edit chips** for the changes people ask for most: rename the app, add a field, change the
  accent, make the AI answers shorter.
- **Say it in words** — *"add a field for how much sleep I got"*. The model returns a patch to the
  spec rather than a replacement spec, so the app keeps its name, its layout and its saved data.

Deterministic edits are pure functions over the spec ([`src/spec/edit.ts`](src/spec/edit.ts)), which
is why they are instant and work with no model at all. The model is reserved for changes that are
genuinely expressed in words — and when it is used, it runs `PREFER_ON_DEVICE`, so editing works in
airplane mode.

**Apps written as code** are edited the same way, in words. Gemini gets the current file and
replies with small search-and-replace patches, applied in place
([`src/ai/hybrid.ts`](src/ai/hybrid.ts)), so a change touches only the lines it needs; a change too
big to patch gets a full rewrite. The last few chat messages go along, so a follow-up like *"no, the
legs too"* makes sense. The chat shows each step with a live clock and a Stop button, and says
"done" only once the app really has changed. If the running app throws errors, freezes or runs out
of memory, von mini sends what happened back to Gemini and fixes it by itself (up to twice), and an
app that keeps crashing is paused rather than taking von mini down. **Clear chat** empties an app's
chat; its versions stay.

After every change:

- a **"what changed"** summary is computed locally in plain words
  ([`src/spec/diff.ts`](src/spec/diff.ts)) and shown above the preview, with an **Undo**;
- the previous spec is snapshotted into **version history**
  ([`src/chat/HistoryPanel.tsx`](src/chat/HistoryPanel.tsx)), where any version can be restored with
  one tap. Up to 30 versions are kept per app, on the device.

## Performance

Measured on the development machine (4 vCPU, Chromium, static web export; median of warm runs).
Bundle sizes are raw / gzip-9 of the initial payload, from `npm run export:web`.

| Metric | Value |
|---|---|
| Initial bundle | 1444 KB raw / 375 KB gzip |
| Time to interactive (warm) | 165 ms |
| First contentful paint (warm) | 128 ms |
| Build flow: first pipeline step visible | 50 ms |
| Build flow: app preview visible | 147 ms |
| Preview render, 0 → 2,000 saved entries | 715 ms → 757 ms (flat) |

What the numbers are made of: routes are code-split so the builder is fetched only when opened;
list rows are memoized and the saved-entry list renders a 25-entry window, which is why render time
is flat from 0 to 2,000 entries; prompts and token budgets are kept small for Nano, with structured
output (`responseConstraint`) and a repair pass rather than retries, so a build normally costs one
round trip; the on-device model is warmed up on first interaction; and generation streams, so the
first token — and the first visible step — arrives long before the last.

`SUBMISSION.md` has the honest before/after comparison, including the one metric that got worse
(the initial bundle grew ~3% to pay for the editing layer and the design system).

## Architecture

```
┌──────────────────── von mini (Expo: Android + Web) ────────────────────┐
│ Builder ─► hybrid router ─► Firebase AI Logic                          │
│                               ├─ Android: firebase-ai + ondevice ─► Nano (AICore)
│                               ├─ Web: firebase/ai ─► Chrome built-in Nano
│                               └─ Cloud: Gemini                         │
│ App spec (JSON) ─► validated ─► native building blocks                 │
│ Code app (HTML, written from the spec) ─► sandboxed WebView/iframe     │
│                                ─► vonmini bridge (AI, storage, voice)  │
│ Arcade games ─► native renderer, offline                               │
│ Storage: AsyncStorage (SQLite in Android app storage / localStorage)   │
└────────────────────────────────────────────────────────────────────────┘
```

## Setup

Requirements: Node 20+, and for Android a JDK 17+, the Android SDK, and a phone that supports Gemini Nano (for example a recent Pixel or Galaxy S) to see on-device inference. Other phones fall back to the cloud.

1. **Firebase project**
   - Create a project and enable **Firebase AI Logic** with the Gemini Developer API.
   - Add a **Web app**, then copy `.env.example` to `.env.local` and fill in its config.
   - Add an **Android app** with package `app.vonmini`, then download `google-services.json` into the repo root. It is git-ignored.
   - Enable **App Check**: reCAPTCHA Enterprise for web (put the site key in `.env.local`); **Play Integrity** for Android, registered with the SHA-256 of the signing key EAS uses (`npx eas-cli@latest credentials`), with "Play recognized" set to not required so APKs installed from outside the Play Store pass; and **debug tokens** for development builds.
2. **Install:** `npm install`
3. **Run on web:** `npm run web` (use desktop Chrome with built-in AI enabled to get on-device Gemini Nano).
4. **Run on Android:** `npm run android` builds a development build with the native bridge. Expo Go cannot load it.
   - Development builds use App Check's debug provider: on first launch the token is printed to logcat (`DebugAppCheckProvider`). Add it in the Firebase console under App Check > Manage debug tokens. Release builds use Play Integrity and need no token.

**Sharing and Remote Config:** in the Firebase console, enable **Authentication > Anonymous**,
create a **Cloud Firestore** database, and deploy the rules: `npx firebase-tools deploy --only
firestore:rules`. Remote Config needs no setup; add any of the parameters listed above to
override their defaults. To develop against local emulators instead, run `npx firebase-tools
emulators:start --only auth,firestore` and set `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1`.

**Offline mode:** set `EXPO_PUBLIC_ON_DEVICE_ONLY=true` in `.env.local` to force every AI call to run on-device (`ONLY_ON_DEVICE`). Private mode is locked on and cloud-only features are disabled. This mode needs no App Check or cloud setup — it is the fastest way to try the whole product, including building and editing apps, without a Firebase project.

**On-device model:** Settings lets you choose which Gemini Nano build the runtime loads — **Gemini Nano 4** (`nano-v4-full`), **Gemini Nano 4 Fast** (`nano-v4-fast`), or the older stable build — and reports which one actually loaded. See [`src/ai/deviceModel.ts`](src/ai/deviceModel.ts).

**Dev-only mock engine:** `EXPO_PUBLIC_MOCK_ENGINE=true` in `.env.local` runs the UI against a local canned engine that never touches the network, for developing the build/edit flows on a machine with no Gemini Nano. It is off by default and cannot run in a release build.

Useful scripts: `npm run lint`, `npm run typecheck`, `npm run export:web`, `npx expo-doctor`.

## Android builds (APK) and over-the-air updates

Builds run in the cloud on **EAS Build**, so no local Android SDK is needed, and JavaScript
changes ship to installed apps through **EAS Update** without a reinstall. Profiles live in
[`eas.json`](eas.json):

| Profile | Output | Use it for | Update channel |
|---|---|---|---|
| `development` | APK with the dev client | day-to-day development (`npx expo start`) | `development` |
| `preview` | **installable APK** | testers, judges, the demo phone | `preview` |
| `production` | Play Store app bundle (AAB) | publishing; the version code auto-increments | `production` |

**One-time setup**

1. Sign in: `npx eas-cli@latest login`
2. Link the project: `npx eas-cli@latest init`, then paste the project ID it prints into
   `EAS_PROJECT_ID` in [`app.config.ts`](app.config.ts) and commit it (it is not a secret). OTA
   updates are switched on once it is set.
3. Give EAS the Firebase config, which is git-ignored, as EAS environment variables. Do this for
   each environment you build (`development`, `preview`, `production`):
   - `npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret`
   - `npx eas-cli@latest env:push --environment preview --path .env.local` (the `EXPO_PUBLIC_*` values)

**Build an APK:** `npm run build:apk`. EAS prints a link and a QR code; open it on the phone to
install. `npm run build:dev` makes a development build and `npm run build:release` a Play Store
bundle.

APKs from the `preview` and `production` profiles are release builds, so they attest with App
Check's **Play Integrity** provider: any real phone with Google Play services can make cloud calls
with no per-phone setup. Development builds use the **debug provider** instead: each phone prints
its own token to logcat on first launch (`DebugAppCheckProvider`); add it in the Firebase console
under App Check > Manage debug tokens. On-device features (Gemini Nano, voice) never need App
Check.

**Ship an update without a new APK:** after a JavaScript-only change, run
`npm run update:preview -- --message "What changed"`. Phones running the `preview` APK download
it on the next launch and apply it on the launch after, or straight away from
**Settings > App updates**. Use `npm run update:production` for Play Store builds.

The runtime version uses Expo's **fingerprint** policy, so any native change (the Kotlin bridge in
`modules/nano-bridge`, a new native library, a config plugin) produces a new runtime. Updates are
only delivered to builds with a matching runtime, so after a native change, make a new APK; an old
one will never receive JavaScript it can't run.

### Automated with GitHub Actions

| Workflow | When | What |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | every pull request and push to `master` | typecheck, lint, web build (no secrets) |
| [`eas.yml`](.github/workflows/eas.yml) | push to `master` | OTA update to the `preview` channel |
| | **Actions → EAS → Run workflow** | OTA update, APK build, or both, for `preview` or `production` |
| | push a tag like `v1.0.0` | APK build **and a GitHub Release** with `von-mini.apk` attached; the README's download link always points at the newest one |

An APK build waits for EAS, then attaches the `.apk` to the workflow run and links its install
page (with a QR code) in the run summary. Secrets live only in GitHub (set them with
`gh secret set`), and the workflow writes them to files at run time; nothing is stored in EAS:

| Secret | Contents |
|---|---|
| `EXPO_TOKEN` | an access token from expo.dev → Settings → Access tokens |
| `GOOGLE_SERVICES_JSON` | the contents of `google-services.json` |
| `EXPO_PUBLIC_ENV` | the `EXPO_PUBLIC_*` lines of a `.env` file (Firebase web config, etc.) |
| `APPCHECK_DEBUG_TOKEN` | optional, for the **Engine eval** workflow only: a web App Check debug token (Firebase console > App Check > Manage debug tokens). App Check is enforced, so without it the eval's cloud calls are all refused. It is added only to the eval's throwaway web build. |

`google-services.json` and `.env` stay git-ignored; [`.easignore`](.easignore) lets EAS upload the
copies the workflow writes. Don't put the App Check debug token in `EXPO_PUBLIC_ENV`: every
`EXPO_PUBLIC_*` value is compiled into the app.

`master` is protected by a ruleset: changes land only through pull requests with an approving
review, and force pushes and branch deletion are blocked. GitHub doesn't let anyone approve their
own pull request, so repository admins may bypass the review requirement, but only from a pull
request, never with a direct push.

## Testing it

1. Open a **built-in starter app** (Interview Coach, Mood Journal, Tone Fixer, Meeting Notes, Flashcards, Habit Tracker, Expense Notes, Recipe Scaler, Workout Log), or a game in the **Arcade** tab. They work immediately, offline too.
2. Type an entry and tap an ✨ AI button. The answer shows a 📱 On-device or ☁️ Cloud badge.
3. Tap **Save**. Entries are stored on the device and shown under History.
4. On the home screen, describe a new app and tap **Build**. A live panel shows each pipeline step as it happens.
5. **Edit what you built:** tap a block in the preview to select it and change it in the inspector; or tap a quick-edit chip; or say *"add a field for the date"* in the chat tab. Each change shows a plain-words summary with an **Undo**.
6. Open the **History** tab and restore an earlier version.
7. Turn on **airplane mode** (or 🔒 Private) and do 4–6 again. Gemini Nano builds and edits the app on-device.
8. Online, build a game (*"a chess game"*) or an app with its own rules. After the blocks version, Gemini writes the full code version step by step; open its chat and ask for a change (*"make the pieces blue"*), then a follow-up (*"darker"*).
9. Open the **Chat** tab and ask anything, typed or by the mic.

## Roadmap

Ideas under consideration, not built yet:

- **Photos in apps.** A photo block (camera or gallery) whose AI looks at the picture: snap a meal
  for the calorie tracker, a receipt for an expense log, a plant for a care journal. Cloud Gemini
  takes images; Gemini Nano does on newer phones (and in Chrome). The plan is to send photos on-device
  first and use the cloud only when the phone's Nano can't read images (never in Private mode).
- **Chat that becomes an app.** Turn a Chat-tab conversation into an app ("make this a tracker").
- **iOS.** A Swift bridge to Apple Foundation Models through Firebase AI Logic.

## Built during #BuildHybridAI 2026

Everything in this repository was written during the submission period: the first commit is dated
**2026-11-22**, inside the Nov 11–30 window, and `git log --reverse` shows the whole history. It
was started from the standard `create-expo-app` blank TypeScript template, whose LICENSE was
replaced with Apache-2.0. It uses the open-source libraries listed in `package.json`, and AI coding
assistants were used during development. [`SUBMISSION.md`](SUBMISSION.md) §5 summarises what was
built.

## License

[Apache-2.0](LICENSE)
