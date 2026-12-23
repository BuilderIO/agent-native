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
            if ["SecurityAgent", "authorizationhost"].contains(owner)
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
          app.bundleIdentifier == "com.agentnative.myfigcraft" else {
        fatalError("Expected the launched My FigCraft process")
    }
    if args[1] == "quit" {
        guard app.terminate() else { fatalError("Quit request failed") }
    } else if args[1] == "drag" {
        // FigCraft releases any button macOS does not report as held, so an orbit needs a real press.
        guard CGPreflightPostEventAccess() else { fatalError("This runner does not allow posted mouse events") }
        guard args.count == 8, let windowId = Int(args[3]) else { fatalError("Expected drag <pid> <window> <x0> <y0> <x1> <y1>") }
        let points = args[4...7].compactMap(Double.init)
        guard points.count == 4 else { fatalError("Expected four coordinates") }
        app.activate()
        Thread.sleep(forTimeInterval: 0.5)
        func frame() -> CGRect {
            guard NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else { fatalError("My FigCraft is not in front") }
            guard let w = windows().first(where: { ($0[kCGWindowNumber as String] as? Int) == windowId }),
                  (w[kCGWindowOwnerPID as String] as? Int32) == pid,
                  let bounds = w[kCGWindowBounds as String] as? NSDictionary,
                  let rect = CGRect(dictionaryRepresentation: bounds) else { fatalError("My FigCraft window is gone") }
            return rect
        }
        let rect = frame()
        let from = CGPoint(x: rect.minX + points[0], y: rect.minY + points[1])
        let to = CGPoint(x: rect.minX + points[2], y: rect.minY + points[3])
        guard rect.contains(from), rect.contains(to) else { fatalError("Drag would leave the window") }
        // Windows are listed front to back. Anything above the editor at these points would take the press.
        for point in [from, to] {
            let top = windows().first {
                guard ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0,
                      let bounds = $0[kCGWindowBounds as String] as? NSDictionary,
                      let r = CGRect(dictionaryRepresentation: bounds) else { return false }
                return r.contains(point)
            }
            guard (top?[kCGWindowNumber as String] as? Int) == windowId else { fatalError("Another window covers the canvas") }
        }
        let source = CGEventSource(stateID: .hidSystemState)
        func post(_ type: CGEventType, _ at: CGPoint) {
            guard let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: at, mouseButton: .left) else {
                fatalError("Cannot create a mouse event")
            }
            event.post(tap: .cghidEventTap)
        }
        post(.mouseMoved, from)
        Thread.sleep(forTimeInterval: 0.2)
        post(.leftMouseDown, from)
        // Hold still for several frames first, as a hand does.
        Thread.sleep(forTimeInterval: 0.2)
        let held = CGEventSource.buttonState(.combinedSessionState, button: .left)
        let steps = 36
        for i in 1...steps {
            let t = Double(i) / Double(steps)
            post(.leftMouseDragged, CGPoint(x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t))
            Thread.sleep(forTimeInterval: 1.0 / 60)
        }
        post(.leftMouseUp, to)
        guard held else { fatalError("macOS did not report the button as held") }
        guard frame() == rect else { fatalError("The drag moved the window") }
        print("Dragged with a held button")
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
