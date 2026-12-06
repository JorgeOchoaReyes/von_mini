# How von mini works

The details behind the [README](../README.md): how apps are built and edited, voice, the other
Firebase products, performance and the architecture. For building and releasing it yourself, see
[DEVELOPMENT.md](DEVELOPMENT.md).

## Two layers: a blocks plan, then real code

Gemini Nano is small: it is unreliable at writing whole HTML/JS apps, but good at **structured
output**. So every app starts as an **app spec**: a short JSON description of a screen built from
prebuilt blocks (inputs, choices, checklists, stats, charts, AI buttons, dice, games, voice, save,
history). See [`src/spec/types.ts`](../src/spec/types.ts). The spec is validated and repaired before it
is rendered ([`src/spec/validate.ts`](../src/spec/validate.ts)) by native blocks
([`src/runtime/SpecRenderer.tsx`](../src/runtime/SpecRenderer.tsx)). This is what makes *offline,
on-device* app building dependable, and it's why a usable app appears in seconds.

Online, that spec becomes the plan for a **full app written as code**: Gemini in the cloud (a
stronger model, `html_model`) writes one self-contained HTML file with everything a great app or
game of that kind would have. Writing streams, so you see each step (reading, planning, writing the
code, with a live line count). If the answer hits the output limit, von mini asks Gemini to carry on
from where it stopped. The code runs in a sandbox (an Android WebView or a web iframe with
`sandbox="allow-scripts"`, and a Content Security Policy that blocks all network access) and can
reach only a tiny `vonmini` bridge ([`src/runtime/bridge.ts`](../src/runtime/bridge.ts)):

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

**Look and orientation.** A new code app designs its own look (`design: 'own'` in the spec): the
page gets only a minimal reset, plus `<html data-scheme="light|dark">` so it can follow the
phone's mode with its own palette. Apps written before this, or switched to *von mini style* in
the ⋯ menu, are drawn with von mini's comic design system instead. The runner picks the styles
from what the code uses ([`stylesFor`](../src/ai/htmlSafety.ts)), so an app keeps looking right
while it's being restyled. Each code app can also be set to **Portrait**, **Landscape** or
**Auto-rotate** (`orientation` in the spec). The design picks landscape for things played sideways
(racing, platformers), the prompt lays the app out for that shape, and the app screen locks to it
through Expo Router's per-screen `orientation`. Changing either setting rewrites the layout to fit,
in the background.

## Editing an app

Regenerating an app to change it is the wrong shape for this problem: it is slow, it loses the
entries you already saved, and it silently rearranges the layout you had learned. So a change to a
built app is a **patch against its spec**, not a new app. Three ways to make one, all of them
instant:

- **Tap a block in the preview** to select it and edit its label, placeholder, options or type in
  the docked inspector — or move and delete it ([`src/runtime/SpecEditor.tsx`](../src/runtime/SpecEditor.tsx)).
- **Quick-edit chips** for the changes people ask for most: rename the app, add a field, change the
  accent, make the AI answers shorter.
- **Say it in words** — *"add a field for how much sleep I got"*. The model returns a patch to the
  spec rather than a replacement spec, so the app keeps its name, its layout and its saved data.

Deterministic edits are pure functions over the spec ([`src/spec/edit.ts`](../src/spec/edit.ts)), which
is why they are instant and work with no model at all. The model is reserved for changes that are
genuinely expressed in words — and when it is used, it runs `PREFER_ON_DEVICE`, so editing works in
airplane mode.

**Apps written as code** are edited the same way, in words. Gemini gets the current file and
replies with small search-and-replace patches, applied in place
([`src/ai/hybrid.ts`](../src/ai/hybrid.ts)), so a change touches only the lines it needs; a change too
big to patch gets a full rewrite. The last few chat messages go along, so a follow-up like *"no, the
legs too"* makes sense. The chat shows each step with a live clock and a Stop button, and says
"done" only once the app really has changed. If the running app throws errors, freezes or runs out
of memory, von mini sends what happened back to Gemini and fixes it by itself (up to twice), and an
app that keeps crashing is paused rather than taking von mini down. **Clear chat** empties an app's
chat; its versions stay.

After every change:

- a **"what changed"** summary is computed locally in plain words
  ([`src/spec/diff.ts`](../src/spec/diff.ts)) and shown above the preview, with an **Undo**;
- the previous spec is snapshotted into **version history**
  ([`src/chat/HistoryPanel.tsx`](../src/chat/HistoryPanel.tsx)), where any version can be restored with
  one tap. Up to 30 versions are kept per app, on the device.

## Voice: talk to your apps

Every app can be used by voice, and you can build and edit apps by voice. It is a **cascade** of
three on-device steps, so it keeps working in airplane mode:

1. **Speech-to-text.** The platform recognizer, asked to stay on the device: Android's
   `SpeechRecognizer` with `requiresOnDeviceRecognition` (through `expo-speech-recognition`), and
   Chrome's Web Speech API with `processLocally` where the browser supports it
   ([`src/voice/stt.ts`](../src/voice/stt.ts), [`src/voice/stt.web.ts`](../src/voice/stt.web.ts)).
2. **Gemini Nano** writes the reply through Firebase AI Logic (`PREFER_ON_DEVICE`, or
   `ONLY_ON_DEVICE` offline / in private mode), **streamed**
   ([`src/voice/cascade.ts`](../src/voice/cascade.ts)).
3. **Text-to-speech** with the device's own voices (`expo-speech`; on the web a local voice is
   chosen explicitly). Each sentence is spoken **as soon as it is complete**, while Nano is still
   writing the rest, so a slow on-device model still answers quickly
   ([`src/voice/tts.ts`](../src/voice/tts.ts)).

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

## Other Firebase products

| Product | What it does in von mini | Where |
|---|---|---|
| **Remote Config** | Tunes the product from the console without a release: the cloud model (`cloud_model`, plus `cloud_model_fallback` when its quota runs out), the model that writes code apps (`html_model`), whether new apps also get a code version (`build_as_code`), whether new apps are designed `prefer_in_cloud` or `prefer_on_device` (`build_mode`), extra app-design rules (`spec_rules_extra`), and kill switches for voice input (`voice_input`) and sharing (`sharing`). Bundled defaults mean it behaves the same offline or before the first fetch; Settings shows whether live values are active, and **Settings > Models** lets one phone pick a faster or stronger model without changing everyone's. | Web: `firebase/remote-config`. Android: the native SDK in `modules/nano-bridge` (the JS SDK needs IndexedDB). [`src/remote/`](../src/remote) |
| **Authentication** | Anonymous sign-in, the first time someone shares an app or uses cloud AI, so a shared design has an owner and the daily cloud allowance has someone to count against. No account, no email. | [`src/firebase/services.ts`](../src/firebase/services.ts) |
| **Cloud Firestore** | Holds shared app designs (`shared/{id}`) and each person's cloud AI count for today (`usage/{uid}`: a number and a server timestamp), and nothing else: entries, chats and custom HTML never leave the device. The rules enforce the daily allowance (30 cloud requests per UTC day): a write may only add one, or restart at 1 on a new day, with the server's own time. Security rules let anyone open a design by its link but nobody list them, and only the owner can change or delete one; shape and size are validated. | [`firestore.rules`](../firestore.rules), [`src/share/share.ts`](../src/share/share.ts) |

**Sharing an app** (⋯ → *Share this app*) publishes its design and opens the share sheet. Whoever
opens the link sees what's inside and can **Add to my apps**; the copy's AI then runs on *their*
device. Links are `https://<your web host>/s/<id>` on the web (set `EXPO_PUBLIC_SHARE_BASE_URL`
to your hosted URL so links made on phones open in any browser) or `vonmini://s/<id>` on a phone.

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

[`SUBMISSION.md`](../SUBMISSION.md) has the honest before/after comparison, including the one metric that got worse
(the initial bundle grew ~3% to pay for the editing layer and the design system).
