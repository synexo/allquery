# Allquery on phones

The phone apps are the web client (`clients/web`, built to `dist/web`) inside a native shell, so they play
exactly as the page does: the same engine, the same protocol, the same pictures and words. Nothing here holds
game rules. There are two ways to put Allquery on a phone.

## 1. Install the page (no app store)

The built page is an installable web app: it has a manifest, an icon and a service worker. Open the server's
address in the phone's browser and choose **Add to Home Screen** (iPhone, Safari) or **Install app** (Android,
Chrome). It opens full screen, and with no network it still plays a world of its own in the page.

## 2. Build native apps with Capacitor

You need Node 20+, and Android Studio for Android or Xcode (on a Mac) for iPhone.

```
cd clients/app
npm install                      # installs Capacitor here only, not in the game's own build
ALLQUERY_SERVER=https://your.server npm run web   # the page, pointed at your server
npx cap add android              # once
npx cap add ios                  # once, on a Mac
npm run android                  # or: npm run ios
```

`ALLQUERY_SERVER` is written into `dist/web/config.js` at build time. Without it the app looks for a server at
its own address, finds none, and plays offline in the phone. A player can also point the page at another server
with `?server=https://...` (the page remembers it).

The server lets the apps call it: `capacitor://localhost`, `ionic://localhost`, `https://localhost` and
`http://localhost` are allowed origins for `/api`. Add others with `ALLQUERY_ORIGINS` (comma separated).

## What a new client needs

Any other client (a desktop app, a terminal, a screen reader front end) is a thin renderer over
`engine/protocol.ts`: post commands to `/api/act`, poll `/api/poll` every few seconds in a shared world, and
show each message. Every scene carries `alt` (the picture in words) and suggestions carry `options` (commands to
send on a tap), so a text-only client needs nothing else.
