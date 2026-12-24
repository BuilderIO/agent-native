import AppKit
import CoreGraphics

// window <pid> <executable> <action>. Acts on one process only, and only if it
// is Ghostty Tag running from that exact file.
let args = CommandLine.arguments
guard args.count >= 4, let pid = Int32(args[1]),
      ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true",
      let app = NSRunningApplication(processIdentifier: pid),
      app.bundleIdentifier == "com.agentnative.ghosttytag",
      app.executableURL?.resolvingSymlinksInPath().path
        == URL(fileURLWithPath: args[2]).resolvingSymlinksInPath().path else {
    print("window: not our app")
    exit(1)
}

func fail(_ reason: String) -> Never {
    print("window:", reason)
    exit(1)
}
func waitFor(_ reason: String, seconds: Double = 15, _ condition: () -> Bool) {
    let end = Date(timeIntervalSinceNow: seconds)
    while Date() < end {
        if condition() { return }
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.1))
    }
    fail(reason)
}
func window() -> [String: Any]? {
    let list = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []
    return list.first {
        guard $0[kCGWindowOwnerPID as String] as? Int32 == pid, $0[kCGWindowLayer as String] as? Int == 0,
              let bounds = $0[kCGWindowBounds as String] as? [String: Double] else { return false }
        return (bounds["Width"] ?? 0) >= 450 && (bounds["Height"] ?? 0) >= 160
    }
}
func windowID() -> Int? { window()?[kCGWindowNumber as String] as? Int }
func capture(_ path: String) -> NSBitmapImageRep {
    guard let id = windowID() else { fail("no window") }
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    task.arguments = ["-x", "-o", "-l\(id)", path]
    try? task.run()
    task.waitUntilExit()
    guard task.terminationStatus == 0, let data = try? Data(contentsOf: URL(fileURLWithPath: path)),
          let image = NSBitmapImageRep(data: data) else { fail("no picture") }
    return image
}
func key(_ code: CGKeyCode, _ text: String, _ flags: CGEventFlags = []) {
    guard app.isActive else { fail("app lost focus") }
    for down in [true, false] {
        guard let event = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down) else { fail("no key") }
        event.flags = flags
        let units = Array(text.utf16)
        event.keyboardSetUnicodeString(stringLength: units.count, unicodeString: units)
        event.postToPid(pid)
    }
}
/// The picker fills its highlighted row with the blue accent colour. Typed
/// text, a cursor or a shell message can't.
func filledRow(_ image: NSBitmapImageRep) -> Int {
    var count = 0
    for y in stride(from: 40, to: image.pixelsHigh, by: 2) {
        for x in stride(from: 0, to: image.pixelsWide, by: 2) {
            guard let c = image.colorAt(x: x, y: y)?.usingColorSpace(.sRGB) else { continue }
            if c.blueComponent > 0.7 && c.blueComponent - c.redComponent > 0.4 { count += 1 }
        }
    }
    return count
}

switch args[3] {
case "identify":
    waitFor("no window") { windowID() != nil }

case "quit":
    guard app.terminate() else { fail("quit refused") }
    waitFor("did not quit") { app.isTerminated }

case "stop":
    // Cleanup only. The run has already ended.
    _ = app.terminate()
    for _ in 0..<100 where !app.isTerminated { RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.1)) }
    if !app.isTerminated { _ = app.forceTerminate() }
    waitFor("did not stop") { app.isTerminated }

case "title":
    // title <expected or empty> <picture>. Prints the title the window shows.
    waitFor("no window") { windowID() != nil }
    Thread.sleep(forTimeInterval: 1.5)
    _ = capture(args[5])
    let end = Date(timeIntervalSinceNow: args[4].isEmpty ? 0 : 10)
    var title = window()?[kCGWindowName as String] as? String
    while title != args[4], Date() < end {
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.1))
        title = window()?[kCGWindowName as String] as? String
    }
    guard !app.isTerminated, let title, !title.isEmpty else { fail("title unreadable") }
    print(title)

case "picker":
    // picker <prompt log> <pictures>. The shell adds one line per prompt.
    func prompts() -> Int {
        (try? String(contentsOfFile: args[4], encoding: .utf8))?.split(separator: "\n").count ?? 0
    }
    waitFor("no window") { windowID() != nil }
    waitFor("no first prompt", seconds: 30) { prompts() > 0 }
    app.activate(options: [.activateAllWindows])
    waitFor("not active") { app.isActive }
    Thread.sleep(forTimeInterval: 1.5)
    let seen = prompts()
    for (index, character) in "ls missing-folder".enumerated() {
        key(5, String(character))
        Thread.sleep(forTimeInterval: [0.11, 0.13, 0.10, 0.12][index % 4])
    }
    key(36, "\r")
    // Never type @ while the command is still running.
    waitFor("no prompt after the failed command", seconds: 30) { prompts() > seen }
    Thread.sleep(forTimeInterval: 1.5)
    let before = filledRow(capture(args[5] + "/prompt.png"))
    key(19, "@", .maskShift)
    let path = args[5] + "/picker.png"
    waitFor("picker did not open", seconds: 8) { filledRow(capture(path)) - before > 400 }
    key(53, "\u{1b}")
    waitFor("escape did not close the picker", seconds: 8) {
        filledRow(capture(args[5] + "/escape.png")) - before < 100
    }

default: fail("unknown action")
}
