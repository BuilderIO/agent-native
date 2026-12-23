// Only inspect and operate the disposable runner's own My FigCraft. Never request macOS access.
import AppKit
import CoreGraphics

let args = CommandLine.arguments
func windows() -> [[String: Any]] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { exit(1) }
    return list
}
func prompt() -> Bool {
    let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter",
                  "universalAccessAuthWarn", "Problem Reporter"]
    return windows().contains {
        let title = $0[kCGWindowName as String] as? String ?? ""
        return system.contains($0[kCGWindowOwnerName as String] as? String ?? "") ||
            title.localizedCaseInsensitiveContains("keychain")
    }
}
func access() -> String {
    if !CGPreflightPostEventAccess() { return "NO_KEYBOARD_ACCESS" }
    if !CGPreflightScreenCaptureAccess() { return "NO_SCREEN_ACCESS" }
    return "OK"
}
if args[1] == "access" {
    print(access())
    exit(0)
}
if args[1] == "watch" {
    func report(_ result: String) {
        do { try result.write(toFile: args[2], atomically: true, encoding: .utf8) } catch { exit(1) }
    }
    report("clear")
    while !prompt() { Thread.sleep(forTimeInterval: 0.5) }
    report("prompt")
    exit(1)
}
guard let pid = Int32(args[2]), pid > 1, let app = NSRunningApplication(processIdentifier: pid),
      app.bundleIdentifier == "com.agentnative.myfigcraft" else { exit(1) }
if args[1] == "quit" {
    exit(app.terminate() ? 0 : 1)
}
func ordinary() -> [[String: Any]] {
    windows().filter {
        ($0[kCGWindowLayer as String] as? Int) == 0 && ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0
    }
}
if args[1] == "window" {
    for w in ordinary() where (w[kCGWindowOwnerPID as String] as? Int32) == pid {
        if let bounds = w[kCGWindowBounds as String] as? [String: Double],
           (bounds["Width"] ?? 0) >= 500, (bounds["Height"] ?? 0) >= 300,
           let id = w[kCGWindowNumber as String] as? Int { print(id) }
    }
    exit(0)
}
guard access() == "OK", !prompt(), let id = Int(args[3]) else { exit(1) }
if args[1] == "front" {
    app.activate(options: [.activateAllWindows])
    let deadline = Date().addingTimeInterval(10)
    while NSWorkspace.shared.frontmostApplication?.processIdentifier != pid {
        guard Date() < deadline else { exit(1) }
        RunLoop.current.run(until: Date().addingTimeInterval(0.1))
    }
}
func verify() -> [String: Double] {
    guard !app.isTerminated, !prompt(), access() == "OK",
          NSWorkspace.shared.frontmostApplication?.processIdentifier == pid,
          let w = ordinary().first, (w[kCGWindowOwnerPID as String] as? Int32) == pid,
          (w[kCGWindowNumber as String] as? Int) == id,
          let bounds = w[kCGWindowBounds as String] as? [String: Double] else { exit(1) }
    return bounds
}
let bounds = verify()
if args[1] == "front" || args[1] == "check" {
    print(Int(bounds["Width"] ?? 0), Int(bounds["Height"] ?? 0))
    exit(0)
}
// Shift+1 fits the design. Shift+3 toggles the actual command. Key-up always targets the same process.
guard args[1] == "fit" || args[1] == "toggle" else { exit(1) }
let key: CGKeyCode = args[1] == "fit" ? 18 : 20
func event(_ key: CGKeyCode, down: Bool, shift: Bool) -> CGEvent {
    guard let e = CGEvent(keyboardEventSource: nil, virtualKey: key, keyDown: down) else { exit(1) }
    e.flags = shift ? .maskShift : []
    return e
}
let shiftDown = event(56, down: true, shift: true)
let shiftUp = event(56, down: false, shift: false)
let down = event(key, down: true, shift: true)
let up = event(key, down: false, shift: true)
guard verify() == bounds else { exit(1) }
shiftDown.postToPid(pid)
down.postToPid(pid)
up.postToPid(pid)
shiftUp.postToPid(pid)
