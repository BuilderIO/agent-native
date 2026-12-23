import AppKit
import ApplicationServices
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

func describeWindow(_ w: [String: Any]) -> String {
    let num = w[kCGWindowNumber as String] as? Int ?? -1
    let owner = w[kCGWindowOwnerName as String] as? String ?? ""
    let ownerPid = w[kCGWindowOwnerPID as String] as? Int32 ?? -1
    let layer = w[kCGWindowLayer as String] as? Int ?? 0
    let alpha = w[kCGWindowAlpha as String] as? Double ?? 1
    let title = w[kCGWindowName as String] as? String ?? ""
    let boundsText: String
    if let r = windowRect(w) {
        boundsText = "(\(Int(r.minX)),\(Int(r.minY)),\(Int(r.width))x\(Int(r.height)))"
    } else {
        boundsText = "(none)"
    }
    return "id=\(num) owner=\"\(owner)\" pid=\(ownerPid) layer=\(layer) alpha=\(alpha) title=\"\(title)\" bounds=\(boundsText)"
}

/// The window that macOS itself would give a press at this point to, unless it is ours. Windows that let the mouse
/// through, such as the Dock's invisible one over the whole display, don't count.
func coveringWindow(in list: [[String: Any]], at point: CGPoint, above windowId: Int) -> [String: Any]? {
    _ = NSApplication.shared // Connects to the window server. It is never activated.
    let height = CGDisplayBounds(CGMainDisplayID()).height
    let hit = NSWindow.windowNumber(at: NSPoint(x: point.x, y: height - point.y), belowWindowWithWindowNumber: 0)
    guard hit != windowId else { return nil }
    return list.first { ($0[kCGWindowNumber as String] as? Int) == hit } ?? [kCGWindowNumber as String: hit]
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
    } else if args[1] == "drag" {
        // FigCraft releases any button macOS does not report as held, so an orbit needs a real press.
        guard CGPreflightPostEventAccess() else { fail("This runner does not allow posted mouse events") }
        guard args.count == 8, let windowId = Int(args[3]) else { fail("Expected drag <pid> <window> <x0> <y0> <x1> <y1>") }
        let points = args[4...7].compactMap(Double.init)
        guard points.count == 4 else { fail("Expected four coordinates") }

        func findTarget(in list: [[String: Any]]) -> ([String: Any], CGRect)? {
            guard let w = list.first(where: { ($0[kCGWindowNumber as String] as? Int) == windowId }),
                  (w[kCGWindowOwnerPID as String] as? Int32) == pid,
                  let rect = windowRect(w) else { return nil }
            return (w, rect)
        }

        // Bring our own My FigCraft window to the front and wait with a strict deadline until
        // nothing covers the canvas drag points. Never click or dismiss any other app's window.
        let deadline = Date().addingTimeInterval(15.0)
        var readyRect: CGRect?
        var readyFrom = CGPoint.zero
        var readyTo = CGPoint.zero
        var lastList: [[String: Any]] = []
        var lastReason = "My FigCraft is not ready"

        while true {
            _ = app.unhide()
            _ = app.activate(options: [.activateAllWindows])
            if AXIsProcessTrusted() {
                let axApp = AXUIElementCreateApplication(pid)
                var value: CFTypeRef?
                if AXUIElementCopyAttributeValue(axApp, kAXWindowsAttribute as CFString, &value) == .success,
                   let axWindows = value as? [AXUIElement] {
                    for axWin in axWindows {
                        AXUIElementPerformAction(axWin, kAXRaiseAction as CFString)
                    }
                }
            }
            Thread.sleep(forTimeInterval: 0.25)

            let list = windows()
            lastList = list
            let front = NSWorkspace.shared.frontmostApplication
            if front?.processIdentifier != pid {
                lastReason = "My FigCraft is not in front (frontmost: \"\(front?.localizedName ?? "")\" pid=\(front?.processIdentifier ?? -1) bundle=\(front?.bundleIdentifier ?? ""))"
            } else if let (_, rect) = findTarget(in: list) {
                let from = CGPoint(x: rect.minX + points[0], y: rect.minY + points[1])
                let to = CGPoint(x: rect.minX + points[2], y: rect.minY + points[3])
                let mid = CGPoint(x: (from.x + to.x) / 2.0, y: (from.y + to.y) / 2.0)
                if !rect.contains(from) || !rect.contains(to) {
                    fail("Drag would leave the window: rect=(\(Int(rect.minX)),\(Int(rect.minY)),\(Int(rect.width))x\(Int(rect.height))) from=(\(Int(from.x)),\(Int(from.y))) to=(\(Int(to.x)),\(Int(to.y)))")
                }
                let checks: [(String, CGPoint)] = [("from", from), ("mid", mid), ("to", to)]
                var blockers: [String] = []
                for (label, pt) in checks {
                    if let blocker = coveringWindow(in: list, at: pt, above: windowId) {
                        blockers.append("\(label)(\(Int(pt.x)),\(Int(pt.y))): \(describeWindow(blocker))")
                    }
                }
                if blockers.isEmpty {
                    readyRect = rect
                    readyFrom = from
                    readyTo = to
                    break
                }
                lastReason = "Another window covers the canvas: " + blockers.joined(separator: "; ")
            } else {
                lastReason = "My FigCraft window \(windowId) is gone"
            }

            if Date() >= deadline {
                let targetDesc = findTarget(in: lastList).map { describeWindow($0.0) } ?? "missing(id=\(windowId))"
                var above: [String] = []
                for w in lastList {
                    if (w[kCGWindowNumber as String] as? Int) == windowId { break }
                    above.append("  - \(describeWindow(w))")
                    if above.count >= 15 { break }
                }
                logErr("Target window: \(targetDesc)")
                logErr("Windows above target (\(above.count) shown):")
                for line in above { logErr(line) }
                fail(lastReason)
            }
        }

        guard let rect = readyRect else { fail(lastReason) }
        let from = readyFrom
        let to = readyTo

        let source = CGEventSource(stateID: .hidSystemState)
        func post(_ type: CGEventType, _ at: CGPoint) {
            guard let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: at, mouseButton: .left) else {
                fail("Cannot create a mouse event")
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
        guard held else { fail("macOS did not report the button as held") }
        let afterList = windows()
        guard NSWorkspace.shared.frontmostApplication?.processIdentifier == pid,
              let (_, afterRect) = findTarget(in: afterList),
              afterRect == rect else {
            fail("The drag moved or lost the window")
        }
        print("Dragged with a held button rect=(\(Int(rect.minX)),\(Int(rect.minY)),\(Int(rect.width))x\(Int(rect.height))) from=(\(Int(from.x)),\(Int(from.y))) to=(\(Int(to.x)),\(Int(to.y)))")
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
