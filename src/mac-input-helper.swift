import AppKit
import ApplicationServices
import Foundation

func fail(_ message: String, _ code: Int32 = 1) -> Never {
  FileHandle.standardError.write(Data((message + "\n").utf8))
  exit(code)
}

func argValue(_ name: String) -> String? {
  let args = CommandLine.arguments
  guard let index = args.firstIndex(of: name), index + 1 < args.count else {
    return nil
  }
  return args[index + 1]
}

func hasFlag(_ name: String) -> Bool {
  CommandLine.arguments.contains(name)
}

func targetApplication() -> NSRunningApplication? {
  if let pidText = argValue("--target-pid"), let pid = Int32(pidText) {
    return NSRunningApplication(processIdentifier: pid)
  }

  if let appName = argValue("--target-app")?.lowercased(), !appName.isEmpty {
    return NSWorkspace.shared.runningApplications.first { app in
      app.localizedName?.lowercased() == appName || app.bundleIdentifier?.lowercased() == appName
    }
  }

  return NSWorkspace.shared.frontmostApplication
}

func eventFlags(from modifiersText: String?) -> CGEventFlags {
  var flags = CGEventFlags()
  let modifiers = Set((modifiersText ?? "").split(separator: ",").map { String($0).trimmingCharacters(in: .whitespacesAndNewlines) })

  if modifiers.contains("ctrl") {
    flags.insert(.maskControl)
  }
  if modifiers.contains("shift") {
    flags.insert(.maskShift)
  }
  if modifiers.contains("alt") {
    flags.insert(.maskAlternate)
  }
  if modifiers.contains("command") {
    flags.insert(.maskCommand)
  }

  return flags
}

func requireAccessibility() {
  if AXIsProcessTrusted() {
    return
  }

  let promptKey = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as NSString
  let options = [promptKey: true] as CFDictionary
  _ = AXIsProcessTrustedWithOptions(options)
  fail("Accessibility permission is not granted for Trivia Remote. Open System Preferences > Security & Privacy > Privacy > Accessibility, unlock the panel, and allow Trivia Remote.", 64)
}

func postKey(keyCode: CGKeyCode, flags: CGEventFlags, to app: NSRunningApplication) {
  let source = CGEventSource(stateID: .hidSystemState)
  guard let down = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: true),
    let up = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: false)
  else {
    fail("Could not create keyboard event.")
  }

  down.flags = flags
  up.flags = flags

  down.postToPid(app.processIdentifier)
  usleep(40_000)
  up.postToPid(app.processIdentifier)
}

func postMediaKey(_ mediaKey: Int) {
  let downData = (mediaKey << 16) | 0xA00
  let upData = (mediaKey << 16) | 0xB00

  for data in [downData, upData] {
    guard let event = NSEvent.otherEvent(
      with: .systemDefined,
      location: .zero,
      modifierFlags: [],
      timestamp: ProcessInfo.processInfo.systemUptime,
      windowNumber: 0,
      context: nil,
      subtype: 8,
      data1: data,
      data2: -1
    )?.cgEvent else {
      fail("Could not create media key event.")
    }

    event.post(tap: .cghidEventTap)
  }
}

let command = argValue("--command") ?? ""
requireAccessibility()

switch command {
case "key":
  guard let keyCodeText = argValue("--key-code"), let keyCodeNumber = UInt16(keyCodeText) else {
    fail("Missing --key-code.")
  }
  guard let app = targetApplication() else {
    fail("Could not find a target application for keyboard input.")
  }
  if hasFlag("--focus") {
    app.activate(options: [.activateIgnoringOtherApps])
    usleep(150_000)
  }
  postKey(keyCode: CGKeyCode(keyCodeNumber), flags: eventFlags(from: argValue("--modifiers")), to: app)

case "media":
  guard let mediaKeyText = argValue("--media-key"), let mediaKey = Int(mediaKeyText) else {
    fail("Missing --media-key.")
  }
  postMediaKey(mediaKey)

default:
  fail("Unsupported command: \(command)")
}
