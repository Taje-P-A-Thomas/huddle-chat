# Huddle · real-time chat (concept app)

![CI](https://github.com/Taje-P-A-Thomas/huddle-chat/actions/workflows/ci.yml/badge.svg)

A polished chat app for **Android, iPhone and web** from one React Native codebase.
Concept project by **Taje Thomas**: the brand, contacts and replies are made up; the Live Lobby is genuinely real-time.

| Chats | Conversation | Live between two devices |
|---|---|---|
| ![Chats](docs/screenshots/02-chats.png) | ![Chat](docs/screenshots/05-reply.png) | ![Live](docs/screenshots/07-live-tab2.png) |

## Features
- **Live Lobby across phones:** anyone who opens Huddle on any phone or browser joins the same live room through a free relay (a Vercel function over a free Neon Postgres table; text only, messages clear after two hours). Tabs in one browser also update instantly. Your own WebSocket relay in /server is still an option in Settings.
- **Design:** Soft rounded chat style with a new speech-bubble logo. New app icon, splash screen and web icon to match (Dec 2026).
- **Motion:** screens slide in, lists and cards ease in one after another, and buttons spring under your finger.
- **Accessibility:** every text colour meets WCAG AA contrast, every input, switch and photo has a label a screen reader can read, tap targets are at least 32 points, and no text is smaller than 11 points. Checked with axe-core on every screen of the test flow.
- **Live messaging** with sending → sent → delivered → read ticks (blue when read)
- **Typing indicators** in the list and the conversation, animated dots
- **Read receipts** you can switch off in Settings
- **Photo sharing** from the library or camera, full-screen viewer
- **Notifications**: in-app banners while you use the app, system notifications when it's in the background (Android channel with vibration)
- **Reactions** (long-press a message), copy text, delete for me
- **Group chats**, pinned and muted chats, unread badges, "Active now" row, search across chats and messages
- **Live Lobby**: a real-time room. Phones talk through the small WebSocket relay in `/server`; on the web preview two browser tabs talk directly (BroadcastChannel)
- Works offline: everything is stored on the device (AsyncStorage)

## Tech
| Layer | Choice |
|---|---|
| App | React Native 0.88, Expo SDK 58, TypeScript (strict) |
| Navigation | Expo Router (file-based: stack + tabs + modal) |
| State | React context with a reducer-style store, persisted to AsyncStorage |
| Real-time | Transport layer: `SimulatedNetwork` (demo contacts) and `LiveTransport` (WebSocket relay or BroadcastChannel) |
| Native APIs | expo-notifications, expo-image-picker, expo-haptics, expo-clipboard, expo-image |
| Server | Node.js + `ws` fan-out relay (`server/relay.js`, ~40 lines) |
| Builds | EAS Build (`eas.json`: APK preview profile), static web export for Vercel |

## Architecture
```
UI (Expo Router screens) ──► ChatProvider (store.tsx)
                               │  send / typing / react / read
                               ▼
                 ┌─────────────┴──────────────┐
        SimulatedNetwork               LiveTransport
   (demo contacts: delivery,     (WebSocket relay on phones,
    read, typing, replies)        BroadcastChannel on web)
                               │
                    NetEvents back into the store:
           message · status · typing · presence · reaction
```
The screens never talk to a network directly, so swapping in Firebase, Supabase or a custom backend means writing one more transport.

## Run it
```bash
npm install
npx expo start          # scan the QR code with Expo Go (Android or iPhone)
npx expo start --web    # browser
```
Live Lobby across phones:
```bash
cd server && npm install && npm start     # ws://<your-computer-ip>:8787
```
Then in the app: **Settings → Live Lobby →** enter `ws://<your-computer-ip>:8787` on each phone.

## Build installable apps
```bash
npx eas-cli@latest build -p android --profile preview   # APK you can install directly
npx eas-cli@latest build -p ios                          # needs an Apple Developer account
```

## Project layout
```
src/app/            screens (Expo Router)
  (tabs)/           Chats, People, Settings
  chat/[id].tsx     conversation
  new.tsx           new chat / group (modal)
src/components/     Avatar, MessageBubble, Ticks, TypingDots, Banner
src/lib/            store, transports, notifications, seed data, theme
server/relay.js     WebSocket relay for the Live Lobby
```

## Try it on any phone

Anyone can use the web version on an iPhone or Android phone, with nothing to install: open https://huddle-chat-five.vercel.app in Safari or Chrome, then tap **Share > Add to Home Screen** (iPhone) or **Install app** (Android). It then opens full screen from its own icon, like an installed app.

On Android you can also install the real app: download it from https://taje-app-downloads.vercel.app, open the file and tap **Install**.

## Expo Go on your own phones, with no computer running

`.github/workflows/expo-go.yml` publishes the app to your Expo account on every push to `main`, for Android and iPhone. It needs one repository secret, `EXPO_TOKEN`, an access token made at expo.dev under **Account settings > Access tokens**. Until that secret exists, the workflow does nothing.

After a run, open its summary on the **Actions** tab and scan the code for your phone with Expo Go (Android) or the Camera app (iPhone). Expo Go has to be signed in to the same Expo account, because since May 2026 it only opens your own projects.

## On an iPhone

The app is built for iOS as well as Android (bundle id in `app.json`). There is no Mac needed for either route.

**1. Free, for trying it out: Expo Go**

1. Install **Expo Go** from the App Store on the iPhone.
2. On a computer with Node.js, on the same Wi-Fi as the phone:
   ```bash
   npm ci
   npx expo start
   ```
3. On a physical iPhone, Expo Go only opens projects from the Expo account it is signed in to. So sign in to Expo Go with your Expo account, and run `npx expo login` with the same account on the computer before `npx expo start`.
4. Scan the QR code with the iPhone camera. The app opens in Expo Go and runs while the computer is on.

Expo Go is for the developer's own testing: it can't share the app with other people.

**2. A real installable iPhone app: EAS Build**

This needs a free Expo account and an Apple Developer Program membership (US$99 a year). Expo's free plan includes 15 iOS builds a month, built in Expo's cloud.

```bash
npm install -g eas-cli
eas login
eas init
eas device:create        # register the iPhone for test installs
eas build -p ios --profile preview
```

`eas build` asks you to sign in to your Apple developer account and creates the certificates. When the build finishes, open its link on the iPhone to install. For TestFlight or the App Store, use `--profile production` and then `eas submit -p ios`.

## Checks
`npm test` runs the unit tests, `npm run lint` and `npm run format:check` run ESLint and Prettier, and `npm run typecheck` runs TypeScript.
GitHub Actions runs all four on every push to main (the CI badge above).
