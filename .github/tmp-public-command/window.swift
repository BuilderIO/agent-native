import AppKit
import CoreGraphics

let args = CommandLine.arguments
func windows() -> [[String: Any]] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        fatalError("Could not inspect this runner's window session")
    }
    return list
}

if args[1] == "watch" {
    // Observe only. Never interact with a credentials prompt.
    var observed = false
    func report(_ result: String) {
        do { try result.write(toFile: args[2], atomically: true, encoding: .utf8) } catch { fatalError("Cannot write observation") }
    }
    report("No keychain dialog observed in visible window metadata. Sampling every 0.5 seconds.")
    while !observed {
        for w in windows() {
            let owner = w[kCGWindowOwnerName as String] as? String ?? ""
            let title = w[kCGWindowName as String] as? String ?? ""
            if ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost"].contains(owner)
                || title.localizedCaseInsensitiveContains("keychain") {
                report("Potential keychain or security prompt observed at \(Date()) from \(owner).")
                observed = true
            }
        }
        Thread.sleep(forTimeInterval: 0.5)
    }
} else {
    guard let pid = Int32(args[2]) else { fatalError("Expected a process id") }
    guard let app = NSRunningApplication(processIdentifier: pid),
          app.bundleIdentifier == "com.agentnative.mycode" else {
        fatalError("Expected the launched My Code process")
    }
    if args[1] == "quit" {
        guard app.terminate() else { fatalError("Quit request failed") }
    } else {
        let candidates = windows().filter {
            ($0[kCGWindowOwnerPID as String] as? Int32) == pid &&
            ($0[kCGWindowLayer as String] as? Int) == 0
        }
        for w in candidates {
            guard let bounds = w[kCGWindowBounds as String] as? [String: Double],
                  (bounds["Width"] ?? 0) >= 500, (bounds["Height"] ?? 0) >= 300,
                  let id = w[kCGWindowNumber as String] as? Int else { continue }
            print(id)
            exit(0)
        }
        fatalError("No visible editor window after 30 seconds")
    }
}
