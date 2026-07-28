# Trivia Remote Beta Release Guide

This guide explains how to host Trivia Remote beta downloads on GitHub Releases.

GitHub Releases is a good fit because it gives you a stable download page, direct file downloads, version history, and no need to use your personal Google Drive.

## Recommended Setup

Create a new public GitHub repository used only for downloads.

Suggested repository name:

```text
trivia-remote-downloads
```

Suggested description:

```text
Beta download page for Trivia Remote
```

This repository does not need to contain the full source code. It can be used only to host release files.

## Files To Upload

Upload both the Windows and Mac builds so hosts on either platform can test it.

Recommended files:

```text
Trivia Remote V2.exe
Trivia Remote V2.4 Mac.dmg
```

Use the newest Mac `.dmg` if the version number changes.

## Create The GitHub Release

1. Open the GitHub repository.
2. Click **Releases**.
3. Click **Draft a new release**.
4. For the tag, enter:

```text
v2-beta
```

5. For the release title, enter:

```text
Trivia Remote V2 Beta
```

6. Check **Set as a pre-release**.
7. Upload the Windows `.exe` and Mac `.dmg` files.
8. Paste the release notes from the section below.
9. Click **Publish release**.

## Release Notes To Paste Into GitHub

```markdown
# Trivia Remote V2 Beta

Trivia Remote is a lightweight remote-control app for trivia hosts.

Run the program on your computer, scan the QR code with your phone, and use your phone to control slides, media, volume, keyboard commands, and custom remote layouts.

It can run over Local Wi-Fi, or through a Cloudflare Backup relay if the venue Wi-Fi blocks device-to-device connections.

## Beta Notice

This is a beta version.

It is being shared for testing and real-world feedback, but it may have bugs, missing polish, or behavior that changes in future versions. It may or may not become a full public release.

Use it at your own discretion, and test it before relying on it during a live show.

## Windows Notes

Windows may show a SmartScreen warning because the app is not code-signed yet.

If that happens, click **More info**, then **Run anyway**.

This warning does not necessarily mean the app is unsafe. It means the app has not gone through Microsoft code-signing reputation yet.

## Mac Notes

macOS may show a warning that Apple could not verify Trivia Remote.

This happens because the Mac build is not signed and notarized through Apple yet.

To open it:

1. Download the `.dmg`.
2. Open the `.dmg`.
3. Drag **Trivia Remote** into **Applications**.
4. If macOS blocks it, open **System Settings** or **System Preferences**.
5. Go to **Privacy & Security**.
6. Use **Open Anyway** for Trivia Remote.

The Mac version may also ask for Accessibility permission so it can send keyboard commands to your slideshow or other apps.

To allow that:

1. Open **System Settings** or **System Preferences**.
2. Go to **Privacy & Security**.
3. Open **Accessibility**.
4. Unlock the settings if needed.
5. Enable **Trivia Remote**.
6. Quit and reopen Trivia Remote.

## Basic Use

1. Open Trivia Remote on your computer.
2. Choose **Local Wi-Fi** or **Cloudflare Backup**.
3. Click **Create Session**.
4. Scan the QR code with your phone.
5. Enter the PIN.
6. Use the phone remote to control the show.

## Cloudflare Backup

If Local Wi-Fi does not work, the venue network may be blocking device-to-device connections.

In that case, use Cloudflare Backup. You will need a free Cloudflare account, and Trivia Remote will walk you through creating your own relay.
```

## What To Post In Discord

```text
Trivia Remote V2 beta is available here:

[PASTE GITHUB RELEASE LINK HERE]

It is a lightweight remote-control app for trivia hosts. Run it on your computer, scan the QR code with your phone, and your phone can control slides, media, volume, keyboard commands, and custom layouts.

This is a beta, so test it before relying on it during a live show.

Windows may show a SmartScreen warning because the app is not code-signed yet. Mac may show an Apple verification warning because the app is not notarized yet. The GitHub release page includes notes for both.
```

## Practical Recommendation

Use one GitHub release page for both downloads.

Do not make separate Discord links for Windows and Mac unless you have to. Send people to the release page so they can choose the correct file and read the notes.

