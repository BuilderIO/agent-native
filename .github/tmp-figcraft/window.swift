import AppKit
import CoreGraphics

let args = CommandLine.arguments

func logErr(_ message: String) {
    try? FileHandle.standardError.write(contentsOf: Data((message + "\n").utf8))
}

func fail(_ message: String) -> Never {
    logErr("window.swift: \(message)")
    exit(1)
}

func windows() -> [[String: Any]] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        fail("Could not inspect this runner's window session")
    }
    return list
}

func windowRect(_ w: [String: Any]) -> CGRect? {
    guard let bounds = w[kCGWindowBounds as String] as? NSDictionary else { return nil }
    return CGRect(dictionaryRepresentation: bounds)
}

if args[1] == "watch" {
    // Observe only. Never interact with a credentials prompt.
    var observed = false
    func report(_ result: String) {
        do { try result.write(toFile: args[2], atomically: true, encoding: .utf8) } catch { fail("Cannot write observation") }
    }
    report("No keychain dialog observed in visible window metadata. Sampling every 0.5 seconds.")
    while !observed {
        for w in windows() {
            let owner = w[kCGWindowOwnerName as String] as? String ?? ""
            let title = w[kCGWindowName as String] as? String ?? ""
            if ["SecurityAgent", "authorizationhost"].contains(owner)
                || title.localizedCaseInsensitiveContains("keychain") {
                report("Potential keychain or security prompt observed at \(Date()) from \(owner).")
                observed = true
            }
        }
        Thread.sleep(forTimeInterval: 0.5)
    }
} else {
    guard let pid = Int32(args[2]) else { fail("Expected a process id") }
    guard let app = NSRunningApplication(processIdentifier: pid),
          app.bundleIdentifier == "com.agentnative.myfigcraft" else {
        fail("Expected the launched My FigCraft process")
    }
    if args[1] == "quit" {
        guard app.terminate() else { fail("Quit request failed") }
    } else if args[1] == "front" {
        // Brings our own window forward once and prints where it is. Never while macOS shows a box of its own.
        let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter",
                      "universalAccessAuthWarn", "Problem Reporter"]
        guard !windows().contains(where: {
            system.contains($0[kCGWindowOwnerName as String] as? String ?? "") && (windowRect($0)?.width ?? 0) >= 100
        }) else { fail("A macOS box is open") }
        app.activate(options: [.activateAllWindows])
        let deadline = Date().addingTimeInterval(15)
        while NSWorkspace.shared.frontmostApplication?.processIdentifier != pid {
            guard Date() < deadline else { fail("My FigCraft did not come to the front") }
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
        Thread.sleep(forTimeInterval: 0.5)
        guard let w = windows().first(where: { ($0[kCGWindowNumber as String] as? Int) == Int(args[3]) }),
              (w[kCGWindowOwnerPID as String] as? Int32) == pid, let r = windowRect(w)
        else { fail("The window is gone") }
        print(Int(r.minX), Int(r.minY), Int(r.width), Int(r.height))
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
        fail("No visible editor window after 30 seconds")
    }
}
