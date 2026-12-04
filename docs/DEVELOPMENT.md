# Developing von mini

Running it locally, building the Android app, shipping over-the-air updates, and the GitHub
Actions that automate them. Back to the [README](../README.md).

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
create a **Cloud Firestore** database, and deploy the rules and indexes: `npx firebase-tools deploy --only
firestore`. `npm run test:rules` checks the rules against the Firestore emulator (needs Java). Remote Config needs no setup; add any of the parameters listed in [HOW-IT-WORKS.md](HOW-IT-WORKS.md#other-firebase-products) to
override their defaults. To develop against local emulators instead, run `npx firebase-tools
emulators:start --only auth,firestore` and set `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1`.

**Explore and admins:** publishing, liking and reporting on Explore need Google sign-in
(Authentication > Google). Admins (no daily limits, Explore moderation) are a custom claim on
their Firebase account, never a database document. Download a service account key from Project
settings > Service accounts, save it as `service-account.json` (git-ignored) or point
`GOOGLE_APPLICATION_CREDENTIALS` at it, then: `npm run admin -- grant you@example.com`
(also `revoke` and `list`). The person signs out and in again, or waits up to an hour, to get it.

**Offline mode:** set `EXPO_PUBLIC_ON_DEVICE_ONLY=true` in `.env.local` to force every AI call to run on-device (`ONLY_ON_DEVICE`). Private mode is locked on and cloud-only features are disabled. This mode needs no App Check or cloud setup — it is the fastest way to try the whole product, including building and editing apps, without a Firebase project.

**On-device model:** Settings lets you choose which Gemini Nano build the runtime loads — **Gemini Nano 4** (`nano-v4-full`), **Gemini Nano 4 Fast** (`nano-v4-fast`), or the older stable build — and reports which one actually loaded. See [`src/ai/deviceModel.ts`](../src/ai/deviceModel.ts).

**Dev-only mock engine:** `EXPO_PUBLIC_MOCK_ENGINE=true` in `.env.local` runs the UI against a local canned engine that never touches the network, for developing the build/edit flows on a machine with no Gemini Nano. It is off by default and cannot run in a release build.

Useful scripts: `npm run lint`, `npm run typecheck`, `npm run export:web`, `npx expo-doctor`.

## Android builds (APK) and over-the-air updates

Builds run in the cloud on **EAS Build**, so no local Android SDK is needed, and JavaScript
changes ship to installed apps through **EAS Update** without a reinstall. Profiles live in
[`eas.json`](../eas.json):

| Profile | Output | Use it for | Update channel |
|---|---|---|---|
| `development` | APK with the dev client | day-to-day development (`npx expo start`) | `development` |
| `preview` | **installable APK** | testers, judges, the demo phone | `preview` |
| `production` | Play Store app bundle (AAB) | publishing; the version code auto-increments | `production` |

**One-time setup**

1. Sign in: `npx eas-cli@latest login`
2. Link the project: `npx eas-cli@latest init`, then paste the project ID it prints into
   `EAS_PROJECT_ID` in [`app.config.ts`](../app.config.ts) and commit it (it is not a secret). OTA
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
| [`ci.yml`](../.github/workflows/ci.yml) | every pull request and push to `master` | typecheck, lint, web build (no secrets) |
| [`eas.yml`](../.github/workflows/eas.yml) | push to `master` | OTA update to the `preview` channel |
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

`google-services.json` and `.env` stay git-ignored; [`.easignore`](../.easignore) lets EAS upload the
copies the workflow writes. Don't put the App Check debug token in `EXPO_PUBLIC_ENV`: every
`EXPO_PUBLIC_*` value is compiled into the app.

`master` is protected by a ruleset: changes land only through pull requests with an approving
review, and force pushes and branch deletion are blocked. GitHub doesn't let anyone approve their
own pull request, so repository admins may bypass the review requirement, but only from a pull
request, never with a direct push.

## If something doesn't work

| You see | What it means | What to do |
|---|---|---|
| Settings says the phone **can't run Gemini Nano** | On-device AI needs a phone with Android's AICore (recent Pixel or Galaxy flagships, for example). An app can't install Nano on other phones. | Nothing: AI runs in the cloud and every feature still works. |
| Settings says Nano **isn't downloaded yet** | Your phone supports it; the model (a few GB) comes from AICore. | It downloads automatically on Wi-Fi, or tap **Download Gemini Nano**. |
| "This model is currently experiencing **high demand**" | Gemini in the cloud is overloaded. On a Nano phone, von mini switches to the device automatically. | Try again in a minute. The project owner can switch the cloud model in Remote Config (`cloud_model`). |
| Every **reply voice** in Settings sounds the same | Android plays its default voice when the chosen one isn't downloaded yet, or when another speech engine (e.g. Samsung's) ignores the choice. The app can't tell which voices are installed. | In Android Settings > **Text-to-speech output**, choose **Speech Services by Google**, then its gear > **Install voice data** > English and download it. Voices can also start working on their own once Android finishes downloading them. |
