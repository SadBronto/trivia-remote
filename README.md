# Trivia Remote

Private phone remote for Google Slides trivia nights.

## Windows V2

Use:

```text
release/exe/Trivia Remote V2.exe
```

Host flow:

1. Open the EXE.
2. Leave **Local Wi-Fi** selected and click **Create Session**.
3. Scan the QR code with a phone.
4. Enter the PIN.
5. If the phone cannot connect, switch to **Cloudflare Backup**, click **Create New QR**, and scan again.
6. Click **Lock Slide Window**.
7. Focus the Google Slides presentation window before the countdown finishes.
8. Run the show from the phone.
9. Close from the tray menu or the app's **Quit** button.

## Mac Port

Mac support is in progress in the V2 dev line.

Expected Mac behavior:

- The same host/phone UI should run in Electron.
- Local Wi-Fi and Cloudflare Backup should work the same way.
- Keyboard, slideshow, media, and volume commands use macOS AppleScript/System Events.
- Lock Slide Window stores the front app/window title instead of a Windows handle.
- macOS will require Accessibility permission before Trivia Remote can send keystrokes to Google Slides, PowerPoint, Keynote, Spotify, or other apps.

Build command, run on a Mac:

```bash
npm install
npm run build:mac
```

The Mac package still needs to be built and tested on actual macOS hardware before calling it release-ready.

## Network Modes

Trivia Remote supports two session paths:

- **Local mode** uses the computer's `192.168.x.x` address. This is fast, private, and works when the phone and computer are on the same Wi-Fi and the venue allows device-to-device traffic.
- **Relay mode** uses a public Trivia Remote relay URL. The computer connects outbound to the relay, the phone connects to that same relay, and commands pass through it. This is the mode for phone cellular data, public Wi-Fi with device isolation, or venues where the phone and laptop cannot see each other directly.

The private TDE Windows build defaults to:

```text
https://trivia-remote-relay.corey-e15.workers.dev
```

Relay mode can also use the Cloudflare Worker in [cloudflare/README.md](cloudflare/README.md), the Node relay server, or any compatible relay that implements the same API.

For Third Degree Entertainment's private build, the Cloudflare relay URL is baked in. For a generic build shared with friends, leave the relay blank so they either use local-only mode or enter their own relay URL.

## Current Controls

- Previous slide
- Next slide
- Enter fullscreen
- Volume down
- Volume up
- Mute
- Previous track
- Play/pause
- Next track

## Development

```powershell
npm install
npm run app
npm run check
npm run smoke
npm run build:win:tmp
npm run build:mac
npm run cloudflare:deploy
```

The app uses a local HTTP relay internally. Hosts should not need to interact with the local URL.
