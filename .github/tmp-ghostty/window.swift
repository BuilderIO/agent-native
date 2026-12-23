import AppKit
import CoreGraphics

let args = CommandLine.arguments
let pid = Int32(args[2])!
guard ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true",
      let app = NSRunningApplication(processIdentifier: pid),
      app.bundleIdentifier == "com.agentnative.ghosttytag" else { exit(1) }

func waitFor(_ condition: () -> Bool) {
    for _ in 0..<100 {
        if condition() { return }
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.1))
    }
    exit(1)
}

if args[1] == "quit" {
    guard app.terminate() else { exit(1) }
    waitFor { app.isTerminated }
    exit(0)
}
func windowID() -> Int? {
    let list = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []
    for window in list {
        guard window[kCGWindowOwnerPID as String] as? Int32 == pid,
              window[kCGWindowLayer as String] as? Int == 0,
              let bounds = window[kCGWindowBounds as String] as? [String: Double],
              (bounds["Width"] ?? 0) >= 450, (bounds["Height"] ?? 0) >= 160 else { continue }
        return window[kCGWindowNumber as String] as? Int
    }
    return nil
}
waitFor { windowID() != nil }
if args[1] == "inspect" { exit(0) }
app.activate(options: [.activateAllWindows])
waitFor { app.isActive }
let id = windowID()!
func capture(_ name: String) throws -> NSBitmapImageRep {
    guard app.isActive, windowID() == id else { exit(1) }
    let path = args[3] + "/" + name + ".png"
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    task.arguments = ["-x", "-o", "-l\(id)", path]
    try task.run()
    task.waitUntilExit()
    guard task.terminationStatus == 0,
          let image = NSBitmapImageRep(data: try Data(contentsOf: URL(fileURLWithPath: path))) else { exit(1) }
    return image
}
func key(_ code: CGKeyCode, _ text: String) {
    guard app.isActive, windowID() == id else { exit(1) }
    for down in [true, false] {
        let event = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down)!
        event.flags = []
        let units = Array(text.utf16)
        event.keyboardSetUnicodeString(stringLength: units.count, unicodeString: units)
        event.postToPid(pid)
    }
}
Thread.sleep(forTimeInterval: 1)
for (index, character) in "git status -sb".enumerated() {
    key(5, String(character))
    Thread.sleep(forTimeInterval: [0.11, 0.13, 0.10, 0.12][index % 4])
}
key(36, "\r")
Thread.sleep(forTimeInterval: 0.8)
let before = try capture("prompt")
key(19, "@")
Thread.sleep(forTimeInterval: 0.6)
let after = try capture("picker")
// A typed character or blinking caret alone cannot create a filled menu row.
var changed = 0
guard before.pixelsWide == after.pixelsWide, before.pixelsHigh == after.pixelsHigh else { exit(1) }
for y in stride(from: 0, to: after.pixelsHigh, by: 3) {
    for x in stride(from: 0, to: after.pixelsWide, by: 3) {
        if before.colorAt(x: x, y: y) != after.colorAt(x: x, y: y) { changed += 1 }
    }
}
guard changed > 250 else { exit(1) }
key(53, "\u{1b}")
