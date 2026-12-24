// Only inspect and operate the disposable runner's own My FigCraft. Never request macOS access.
import AppKit
import Carbon.HIToolbox
import CoreGraphics

let args = CommandLine.arguments
func windowList() -> [[String: Any]]? {
    CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]
}
func windows() -> [[String: Any]] {
    guard let list = windowList() else { exit(1) }
    return list
}
func prompt(in list: [[String: Any]]) -> Bool {
    let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter",
                  "universalAccessAuthWarn", "Problem Reporter"]
    return list.contains {
        let title = $0[kCGWindowName as String] as? String ?? ""
        return system.contains($0[kCGWindowOwnerName as String] as? String ?? "") ||
            title.localizedCaseInsensitiveContains("keychain")
    }
}
func prompt() -> Bool { prompt(in: windows()) }
func access() -> String {
    if !CGPreflightPostEventAccess() { return "NO_KEYBOARD_ACCESS" }
    if !CGPreflightScreenCaptureAccess() { return "NO_SCREEN_ACCESS" }
    return "OK"
}
if args[1] == "layout" {
    // Only the name of the keyboard layout, for example com.apple.keylayout.US.
    guard let source = TISCopyCurrentKeyboardLayoutInputSource()?.takeRetainedValue(),
          let raw = TISGetInputSourceProperty(source, kTISPropertyInputSourceID) else { exit(1) }
    print(Unmanaged<CFString>.fromOpaque(raw).takeUnretainedValue())
    exit(0)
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
func ordinary(in list: [[String: Any]]) -> [[String: Any]] {
    list.filter {
        ($0[kCGWindowLayer as String] as? Int) == 0 && ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0
    }
}
func ordinary() -> [[String: Any]] { ordinary(in: windows()) }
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
// The exact window in front, with its place and size. Never exits, so that a held key can always come up again.
func look() -> [String: Double]? {
    guard !app.isTerminated, access() == "OK", let list = windowList(), !prompt(in: list),
          NSWorkspace.shared.frontmostApplication?.processIdentifier == pid,
          let w = ordinary(in: list).first, (w[kCGWindowOwnerPID as String] as? Int32) == pid,
          (w[kCGWindowNumber as String] as? Int) == id else { return nil }
    return w[kCGWindowBounds as String] as? [String: Double]
}
func verify() -> [String: Double] {
    guard let bounds = look() else { exit(1) }
    return bounds
}
let bounds = verify()
if args[1] == "front" || args[1] == "check" {
    print(Int(bounds["Width"] ?? 0), Int(bounds["Height"] ?? 0))
    exit(0)
}
// Shift+1 fits the design. Shift+3 toggles the actual command. The "hand" ones press the way a person does,
// Shift+0 for 100 %, Shift+1 and Shift+3.
let keys: [String: CGKeyCode] = ["fit": 18, "toggle": 20, "hand-100": 29, "hand-fit": 18, "hand": 20]
guard let key = keys[args[1]] else { exit(1) }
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
// The digit goes down only if the same window is still in front at the same place. Shift always comes up again.
func press(post: (CGEvent) -> Void, wait: (UInt32) -> Void, same: () -> Bool) -> Bool {
    post(shiftDown)
    wait(80_000)
    let ok = same()
    if ok {
        post(down)
        wait(90_000)
        post(up)
        wait(60_000)
    }
    post(shiftUp)
    wait(60_000)
    return ok
}
if args[1].hasPrefix("hand") {
    // The same place in the system where a keyboard's events arrive. They go to the front app, checked just above.
    exit(press(post: { $0.post(tap: .cghidEventTap) }, wait: { usleep($0) }, same: { look() == bounds }) ? 0 : 1)
}
shiftDown.postToPid(pid)
down.postToPid(pid)
up.postToPid(pid)
shiftUp.postToPid(pid)
