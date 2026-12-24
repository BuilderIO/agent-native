// Finds or quits the one My Code window that the test opened. "watch" reports system prompts and never answers one.
import AppKit
import CoreGraphics

let args = CommandLine.arguments
func windows() -> [[String: Any]] {
    CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
}
if args[1] == "prompts" || args[1] == "watch" {
    let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter", "universalAccessAuthWarn"]
    var baseline = true
    repeat {
        let owners = windows().compactMap { $0[kCGWindowOwnerName as String] as? String }.filter { system.contains($0) }
        if !owners.isEmpty {
            for owner in Set(owners) {
                print(owner, owners.filter { $0 == owner }.count)
            }
            fflush(stdout)
            exit(1)
        }
        if args[1] == "prompts" { print(0); exit(0) }
        if baseline { print("baseline 0"); fflush(stdout); baseline = false }
        Thread.sleep(forTimeInterval: 0.15)
    } while true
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
