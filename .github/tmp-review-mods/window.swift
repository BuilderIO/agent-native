// Finds or quits the one My Code window that the test opened. "watch" reports system prompts and never answers one.
import AppKit
import CoreGraphics

let args = CommandLine.arguments
func windows() -> [[String: Any]] {
    CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
}
if args[1] == "prompts" {
    let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter", "universalAccessAuthWarn"]
    print(windows().filter { system.contains($0[kCGWindowOwnerName as String] as? String ?? "") }.count)
    exit(0)
}
if args[1] == "cursor" {
    // Moves only the drawn pointer. It presses nothing and sends no input.
    while let line = readLine() {
        let n = line.split(separator: " ").compactMap { Double($0) }
        if n.count == 2 { CGWarpMouseCursorPosition(CGPoint(x: n[0], y: n[1])) }
    }
    exit(0)
}
guard let pid = Int32(args[2]), let app = NSRunningApplication(processIdentifier: pid),
      app.bundleIdentifier == "com.agentnative.mycode" else { fatalError("Expected the My Code process") }
if args[1] == "quit" {
    guard app.terminate() else { fatalError("Quit request failed") }
    exit(0)
}
for w in windows() where (w[kCGWindowOwnerPID as String] as? Int32) == pid && (w[kCGWindowLayer as String] as? Int) == 0 {
    guard let b = w[kCGWindowBounds as String] as? [String: Double], (b["Width"] ?? 0) >= 500, (b["Height"] ?? 0) >= 300,
          let id = w[kCGWindowNumber as String] as? Int else { continue }
    print(id)
    exit(0)
}
fatalError("No visible editor window")
