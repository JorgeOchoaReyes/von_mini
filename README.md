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

Say or type what you need (*"a calorie tracker that reminds me to log meals"*, *"help me practice
interview questions out loud"*, *"a chess game"*) and von mini builds a working app in seconds,
then writes a full version of it as code, games included. The apps run their AI **on your phone
with Gemini Nano**, keep their data **on the device**, and keep working **in airplane mode**.

It's built on **Firebase AI Logic hybrid inference**: Gemini in the cloud when it adds quality,
Gemini Nano on the device for privacy, cost and offline use, and an automatic switch between them.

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

- 🪄 **Build from a sentence**, typed or spoken. A version from ready-made blocks appears in seconds; online, Gemini then writes the full app or game as code, step by step.
- 🕹️ **Play** eight built-in Arcade games offline, next to the games you build, which come with goals to unlock skins and power-ups.
- ✏️ **Edit** by tapping a block, with a quick-edit chip, or by describing the change in the app's chat. Every change has a plain-words summary and a restorable version.
- 🎙️ **Talk to it**: build, open and use apps by voice. Spoken conversations (mock interviews, language practice) run speech-to-text → Gemini Nano → text-to-speech on the device.
- 💬 **Chat** with Gemini about anything in the Chat tab, and set **daily reminders** from any app.
- 🔗 **Share** an app's design (never your entries) as a link or QR code, or publish it to 🧭 **Explore**, where anyone can play, like and copy it.
- ⏹️ **Never stuck**: builds keep going in the background, show every step, can be stopped, and broken code apps get fixed by themselves.
- 🔒 **Local first**: apps, entries, chats and versions stay on the device; 🔒 Private mode keeps every AI request there too.

## Install it

- **Android:** install [**von-mini.apk**](https://github.com/JorgeOchoaReyes/von_mini/releases/latest/download/von-mini.apk) from the [latest release](https://github.com/JorgeOchoaReyes/von_mini/releases/latest). On a Gemini Nano phone (recent Pixel or Galaxy S) on-device AI downloads on Wi-Fi; elsewhere AI runs in the cloud. Updates arrive over the air.
- **Web:** run it locally ([DEVELOPMENT.md](docs/DEVELOPMENT.md)) in desktop Chrome with built-in AI.

Something not working? See [If something doesn't work](docs/DEVELOPMENT.md#if-something-doesnt-work).

## How it uses Firebase AI Logic

Every AI call goes through Firebase AI Logic with an explicit **inference mode**, chosen per task by
a small router ([`src/ai/hybrid.ts`](src/ai/hybrid.ts)):

| Task | Online | Offline / private mode |
|---|---|---|
| Design an app (its blocks plan) | `PREFER_IN_CLOUD` (Nano as fallback) | `ONLY_ON_DEVICE` |
| Write the app or game as code | `ONLY_IN_CLOUD`, stronger model (`html_model`) | not available; the blocks version works on its own |
| Change an app | `PREFER_ON_DEVICE`; code changes `ONLY_IN_CLOUD` | `ONLY_ON_DEVICE` (blocks) |
| AI inside your apps, Chat, voice | `PREFER_ON_DEVICE` | `ONLY_ON_DEVICE` |

Every answer shows a 📱 On-device or ☁️ Cloud badge, so the hybrid behaviour is visible.

- **Android:** an Expo native module ([`modules/nano-bridge`](modules/nano-bridge)) uses the Firebase AI Logic Android SDK (`firebase-ai` + `firebase-ai-ondevice`) with `OnDeviceConfig(InferenceMode)`, running Gemini Nano through AICore.
- **Web (Chrome):** [`src/ai/engine.web.ts`](src/ai/engine.web.ts) uses `firebase/ai` with `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })` and Chrome's built-in Gemini Nano.
- **App Check** protects every request. **Remote Config** tunes models, routing and kill switches without a release. **Anonymous Auth + Firestore** power app sharing and a daily cloud allowance; entries, chats and code never leave the device.

Apps start as a validated JSON spec of ready-made blocks, which Gemini Nano writes reliably even
offline. Online, that spec becomes the plan for a full HTML app, which runs sandboxed with no
network access and reaches AI, storage and voice only through a small `vonmini` bridge, so even
cloud-written apps run their AI on the device. Details, including editing, voice, performance and
the architecture: [**How von mini works**](docs/HOW-IT-WORKS.md).

## Try it

1. Open a ready-made app (Interview Coach, Mood Journal…) or an Arcade game. They work immediately, offline too.
2. Type an entry, tap an ✨ AI button, and note the 📱/☁️ badge. **Save** keeps it on the device.
3. On Home, describe a new app and build it. Edit it: tap a block, tap a quick-edit chip, or say *"add a field for the date"* in its chat. Restore an earlier version in **History**.
4. Turn on **airplane mode** (or 🔒 Private) and build again: Gemini Nano does it on the device.
5. Online, build *"a chess game"*, then ask its chat for a change and a follow-up (*"make the pieces blue"*, *"darker"*).

## Build it yourself

`npm install`, then `npm run web` or `npm run android`. Firebase setup, the on-device-only mode that
needs no cloud project, EAS builds, over-the-air updates and the GitHub Actions are in
[**DEVELOPMENT.md**](docs/DEVELOPMENT.md).

## Roadmap

Photos in apps (on-device first), turning a Chat conversation into an app, and iOS through Apple
Foundation Models.

## Built during #BuildHybridAI 2026

Everything here was written during the submission period (first commit **2026-11-22**), starting
from the `create-expo-app` blank TypeScript template; AI coding assistants were used.
[`SUBMISSION.md`](SUBMISSION.md) summarises what was built.

## License

[Apache-2.0](LICENSE)
