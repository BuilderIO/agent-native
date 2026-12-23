// Moves and presses the real mouse on one window of the My Code that the test launched. Only on a disposable GitHub Mac.
// It asks for no permission: without it, or when another window is at the point, it does nothing and says so.
import AppKit

func finish(_ code: String, _ facts: [String: Any] = [:]) -> Never {
    let all = facts.merging(["code": code]) { a, _ in a }
    print(String(data: try! JSONSerialization.data(withJSONObject: all), encoding: .utf8)!)
    exit(0)
}
let args = CommandLine.arguments
guard ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true" else { finish("NOT_A_RUNNER") }
guard CGPreflightPostEventAccess() else { finish("NOT_ALLOWED") }
if args.count == 2, args[1] == "allowed" { finish("OK") }
let numbers = args.dropFirst().compactMap { Int($0) }
guard numbers.count == 4 || numbers.count == 6, numbers.count == args.count - 1 else { finish("BAD_REQUEST") }
let (id, pid, x, y) = (numbers[0], numbers[1], numbers[2], numbers[3])

/// The system's own see-through layers over the whole screen. A click passes through them.
let overlays = ["Dock", "Window Server", "SystemUIServer", "Control Center"]
/// Front to back. The first window that covers the point is the one that a click reaches.
func window(at point: CGPoint?) -> [String: Any]? {
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
    return list.first {
        guard let point else { return $0[kCGWindowNumber as String] as? Int == id }
        return frame($0).contains(point) && !overlays.contains($0[kCGWindowOwnerName as String] as? String ?? "")
            && ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0
    }
}
func frame(_ w: [String: Any]?) -> CGRect {
    guard let bounds = w?[kCGWindowBounds as String] else { return .zero }
    return CGRect(dictionaryRepresentation: bounds as! CFDictionary) ?? .zero
}
let before = frame(window(at: nil))
var point = CGPoint(x: before.minX + CGFloat(x), y: before.minY + CGFloat(y))
let top = window(at: point)
guard !before.isEmpty, before.contains(point), top?[kCGWindowNumber as String] as? Int == id,
      top?[kCGWindowOwnerPID as String] as? Int == pid,
      NSRunningApplication(processIdentifier: pid_t(pid))?.bundleIdentifier == "com.agentnative.mycode"
else { finish("WRONG_WINDOW", ["layer": top?[kCGWindowLayer as String] as? Int ?? -1]) }

func post(_ type: CGEventType) {
    CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point, mouseButton: .left)?.post(tap: .cghidEventTap)
    usleep(60_000)
}
post(.mouseMoved)
usleep(200_000)
post(.leftMouseDown)
if numbers.count == 6 {
    let start = point
    for step in 1...12 {
        point = CGPoint(x: start.x + CGFloat(numbers[4] * step) / 12, y: start.y + CGFloat(numbers[5] * step) / 12)
        post(.leftMouseDragged)
    }
    usleep(200_000)
}
post(.leftMouseUp)
usleep(400_000)
let after = frame(window(at: nil))
finish("OK", ["movedX": Int(after.minX - before.minX), "movedY": Int(after.minY - before.minY)])
