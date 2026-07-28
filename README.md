# Trivia Remote

Control a slideshow, media playback, volume, and keyboard commands from your phone during a trivia show.

The computer runs Trivia Remote. Your phone becomes the remote.

**Downloads:** see the [Releases](../../releases) page for the latest Windows (.exe) and Mac (.dmg) builds.

This is a beta version. Test it before relying on it live.

## Windows - Opening the App

1. Download Trivia Remote for Windows.
2. Double-click the .exe file.
3. If Windows shows a warning, click **More info**.
4. Click **Run anyway**.

Windows may show this warning because the app is not code-signed yet. That does not necessarily mean the app is unsafe. It means Windows does not recognize the publisher yet.

## Mac - Installing and Opening the App

1. Download Trivia Remote for Mac.
2. Open the .dmg file.
3. Drag Trivia Remote into Applications.
4. Open Trivia Remote from Applications.

If macOS blocks the app and says Apple could not verify it:

1. Click **Done**.
2. Open System Settings or System Preferences.
3. Go to **Privacy & Security**.
4. Look for the Trivia Remote warning.
5. Click **Open Anyway**.
6. Confirm that you want to open Trivia Remote.

macOS may also ask for Accessibility permission. Trivia Remote needs this so it can send keyboard commands to your slideshow or other apps.

To allow Accessibility permission:

1. Open System Settings or System Preferences.
2. Go to **Privacy & Security**.
3. Open **Accessibility**.
4. Click the lock if the settings are locked.
5. Enable Trivia Remote.
6. Quit and reopen Trivia Remote.

## Starting a Session

1. Open Trivia Remote on your computer.
2. Choose a connection type:
   - **Local Wi-Fi** - use this when your phone and computer are on the same Wi-Fi network.
   - **Cloudflare Backup** - use this if the venue Wi-Fi blocks device-to-device connections, or if your phone needs to use mobile data.
3. Choose a phone layout:
   - **Basic Slideshow** - simple slide and media controls.
   - **Keyboard** - a phone keyboard for sending regular keyboard presses.
   - **Custom** - your own saved button layout.
4. Click **Create Session**.
5. Scan the QR code with your phone.
6. Enter the PIN shown on the computer.
7. Your phone should now show the remote.

## Local Wi-Fi Mode

Local Wi-Fi is the simplest option when it works. Your phone and computer must be connected to the same network.

Some Wi-Fi networks block device-to-device connections. This can happen even on secured Wi-Fi. If the phone page does not load, or the buttons do not work, use Cloudflare Backup instead.

## Cloudflare Backup Mode

Cloudflare Backup lets your phone control the computer even when Local Wi-Fi does not work. You will need a free Cloudflare account. Trivia Remote will walk you through setting up the Cloudflare relay.

Once Cloudflare Backup is set up:

1. Select **Cloudflare Backup**.
2. Click **Create Session**.
3. Scan the QR code.
4. Enter the PIN.

Your phone can use Wi-Fi or mobile data in this mode.

## Basic Slideshow Remote

The Basic Slideshow remote includes:

- Full screen
- Volume down
- Volume up
- Mute
- Previous song
- Play/pause
- Next song
- Previous slide
- Next slide

This is the main remote for most trivia shows.

## Lock Slides

Lock Slides lets Trivia Remote keep sending slide commands to your slideshow window, even if another window is active.

To use it:

1. Open your slideshow.
2. Click **Lock Slide Window** in Trivia Remote.
3. A short timer will start.
4. Before the timer ends, click the slideshow window.
5. When the timer ends, that window is locked.

After that, slide buttons on your phone should keep controlling the locked slideshow window. On Mac, this may lock to the app or window rather than a specific browser tab.

## Keyboard Remote

The Keyboard remote lets your phone send keyboard presses to the computer. Use this for trivia software, PowerPoint shortcuts, browser shortcuts, or anything else that responds to keyboard input.

Mac users must allow Accessibility permission before keyboard commands will work.

## Custom Remote

Custom Remote lets you build and save your own button layout. Each button can have:

- A label
- A preset action
- A recorded keyboard command

Use **Select** for common actions. Use **Record** to press a key or shortcut on the computer and save it to that button. Click **Save** after changing a layout. Saved layouts stay on that computer for future shows.

## Multi-Device Control

Trivia Remote can control more than one computer from the same phone session.

Start the show on the main computer first. Then open Trivia Remote on the additional computer and use **Add This Device**:

- For Cloudflare Backup, enter the join code shown on the main computer and click **Join with Code**.
- For Local Wi-Fi, enter the PIN and click **Find Local Show**, or use **Manual local or relay details** if automatic search fails.

Use Cloudflare Backup for the easiest multi-device setup across different networks.

## Quick Troubleshooting

**Phone page does not load:**
- Make sure the phone and computer are on the same Wi-Fi.
- Try Cloudflare Backup.
- On Local Wi-Fi, your browser may warn that the page is not secure because it is a local http address. Choose Continue if prompted.

**Buttons do not work:**
- Make sure the computer session is still running.
- Make sure the phone is connected to the session.
- On Mac, make sure Trivia Remote has Accessibility permission.
- Try Lock Slide Window if slide buttons are going to the wrong window.

**Media buttons do not work:**
- Make sure your music app is open.
- Try clicking the music app once, then test again.
- Different apps and operating systems handle media buttons differently.

**Slides do not move:**
- Make sure the slideshow is open.
- Try clicking the slideshow window once.
- Try Lock Slide Window.
- Make sure the slideshow itself responds to keyboard navigation.

**Cloudflare setup fails:**
- Make sure your Cloudflare email address is verified.
- Make sure the Cloudflare Workers page has been opened at least once in your Cloudflare dashboard.
- Try the deploy/test button again after a minute.

## Ending a Session

Close Trivia Remote from the app window or tray/menu-bar icon.

- On Windows, you may be able to right-click the tray icon and close it.
- On Mac, quit Trivia Remote from the menu bar or dock.
