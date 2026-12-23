// Presses the real mouse on one window of the My FigCraft that the test launched. Only on a disposable GitHub Mac.
// It asks for no permission. Everything is checked again right before the button goes down. Any doubt means no press,
// and a doubt during a drag releases the button and ends the gesture.
// Arguments: window pid left top width height x y [dx dy [1]], or "allowed", or "selftest", which uses only stand-ins.
// The last 1 means that the window has to stay where it is during the drag.
import AppKit

struct Window: Equatable { var id: Int, pid: Int, frame: CGRect }
struct Request { let window: Window, x: Double, y: Double, by: CGSize?; var still = false }

protocol Screen: AnyObject {
    var allowed: Bool { get }
    var prompts: Int { get }
    /// The process of the active app, and the first ordinary window of the screen.
    var front: (pid: Int, window: Int) { get }
    /// The window that macOS itself would give a press at this point to.
    func hit(_ point: CGPoint) -> Int
    func window(_ id: Int) -> Window?
    func ours(_ pid: Int) -> Bool
    var stopAsked: Bool { get }
    func post(_ type: CGEventType, _ point: CGPoint) -> Bool
    func pause(_ seconds: Double)
}

/// Why nothing may be pressed now, or nil. `frame` is where the window has to be.
func doubt(_ screen: Screen, _ r: Request, _ point: CGPoint, _ frame: CGRect) -> String? {
    guard screen.allowed else { return "NOT_ALLOWED" }
    guard !screen.stopAsked else { return "STOPPED" }
    guard screen.prompts == 0 else { return "SYSTEM_PROMPT" }
    guard let now = screen.window(r.window.id), now.pid == r.window.pid, screen.ours(now.pid) else { return "WRONG_WINDOW" }
    guard now.frame == frame, frame.contains(point) else { return "WINDOW_MOVED" }
    let front = screen.front
    guard front.pid == r.window.pid, front.window == r.window.id else { return "NOT_IN_FRONT" }
    guard screen.hit(point) == r.window.id else { return "COVERED" }
    return nil
}

func gesture(_ screen: Screen, _ r: Request) -> [String: Any] {
    let start = r.window.frame
    let from = CGPoint(x: start.minX + CGFloat(r.x), y: start.minY + CGFloat(r.y))
    var point = from
    if let code = doubt(screen, r, point, start) { return ["code": code] }
    guard screen.post(.mouseMoved, point) else { return ["code": "NOT_POSTED"] }
    screen.pause(0.2)
    if let code = doubt(screen, r, point, start) { return ["code": code] }
    guard screen.post(.leftMouseDown, point) else { return ["code": "NOT_POSTED"] }

    // From here on every way out goes through the release below.
    var lost: String?
    screen.pause(0.06)
    if let by = r.by {
        for step in 1...12 {
            // The window follows the pointer or stays. It must be the same one, still in front, on its way to the goal.
            guard screen.allowed, screen.ours(r.window.pid), let now = screen.window(r.window.id), now.pid == r.window.pid, now.frame.size == start.size,
                  screen.front.pid == r.window.pid, screen.front.window == r.window.id,
                  screen.prompts == 0, !screen.stopAsked, screen.hit(point) == r.window.id
            else { lost = "LOST_DURING_DRAG"; break }
            let movedX: CGFloat = now.frame.minX - start.minX
            let movedY: CGFloat = now.frame.minY - start.minY
            guard onTheWay(movedX, by.width), onTheWay(movedY, by.height), !r.still || now.frame == start else { lost = "LOST_DURING_DRAG"; break }
            let part: CGFloat = CGFloat(step) / 12
            let dx: CGFloat = by.width * part
            let dy: CGFloat = by.height * part
            point = CGPoint(x: from.x + dx, y: from.y + dy)
            guard screen.post(.leftMouseDragged, point) else { lost = "NOT_POSTED"; break }
            screen.pause(0.06)
        }
        if lost == nil { screen.pause(0.2) }
    }
    let released = screen.post(.leftMouseUp, point) || screen.post(.leftMouseUp, point)
    guard released else { return ["code": "NOT_RELEASED"] }
    if let lost { return ["code": lost] }

    screen.pause(0.4)
    guard let end = screen.window(r.window.id), end.pid == r.window.pid, end.frame.size == start.size else { return ["code": "WINDOW_LOST"] }
    guard screen.prompts == 0 else { return ["code": "SYSTEM_PROMPT"] }
    guard screen.front.pid == r.window.pid, screen.front.window == r.window.id else { return ["code": "NOT_IN_FRONT_AFTER"] }
    return ["code": "OK", "movedX": Int(end.frame.minX - start.minX), "movedY": Int(end.frame.minY - start.minY)]
}
func onTheWay(_ moved: CGFloat, _ goal: CGFloat) -> Bool { moved * goal >= 0 && abs(moved) <= abs(goal) + 1 }

var signalled: sig_atomic_t = 0

final class RealScreen: Screen {
    init() {
        _ = NSApplication.shared // Connects to the window server for the hit test. It is never activated.
        for s in [SIGTERM, SIGINT, SIGHUP] { signal(s) { _ in signalled = 1 } }
    }
    private var list: [[String: Any]] {
        CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
    }
    private func frame(_ w: [String: Any]) -> CGRect {
        guard let bounds = w[kCGWindowBounds as String] else { return .zero }
        return CGRect(dictionaryRepresentation: bounds as! CFDictionary) ?? .zero
    }
    var allowed: Bool { CGPreflightPostEventAccess() }
    var stopAsked: Bool { signalled != 0 }
    var prompts: Int {
        // Programs that show macOS's own permission, password and problem boxes, as in inspect.swift.
        let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter",
                      "universalAccessAuthWarn", "Problem Reporter"]
        return list.filter {
            system.contains($0[kCGWindowOwnerName as String] as? String ?? "") && frame($0).width >= 100 && frame($0).height >= 60
        }.count
    }
    var front: (pid: Int, window: Int) {
        let first = list.first { $0[kCGWindowLayer as String] as? Int == 0 && ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0 }
        return (Int(NSWorkspace.shared.frontmostApplication?.processIdentifier ?? 0), first?[kCGWindowNumber as String] as? Int ?? 0)
    }
    func hit(_ point: CGPoint) -> Int {
        // This call counts from the bottom of the main display.
        let height = CGDisplayBounds(CGMainDisplayID()).height
        return NSWindow.windowNumber(at: NSPoint(x: point.x, y: height - point.y), belowWindowWithWindowNumber: 0)
    }
    func window(_ id: Int) -> Window? {
        guard let w = list.first(where: { $0[kCGWindowNumber as String] as? Int == id }) else { return nil }
        return Window(id: id, pid: w[kCGWindowOwnerPID as String] as? Int ?? 0, frame: frame(w))
    }
    func ours(_ pid: Int) -> Bool {
        NSRunningApplication(processIdentifier: pid_t(pid))?.bundleIdentifier == "com.agentnative.myfigcraft"
    }
    func post(_ type: CGEventType, _ point: CGPoint) -> Bool {
        guard let event = CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: point, mouseButton: .left) else { return false }
        event.post(tap: .cghidEventTap)
        return true
    }
    /// Lets news about the active app arrive while it waits.
    func pause(_ seconds: Double) {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.01))
            usleep(5000)
        }
    }
}

/// A made-up screen. `change` runs after every pause, so that something can happen while the gesture waits.
final class StandIn: Screen {
    var allowed = true, prompts = 0, stopAsked = false, bundle = true
    var front = (pid: 7, window: 5), top = 5
    var shown: Window? = Window(id: 5, pid: 7, frame: CGRect(x: 0, y: 30, width: 1440, height: 900))
    var follows = false, posted: [CGEventType] = [], pauses = 0, last = CGPoint.zero
    var change: (StandIn) -> Void = { _ in }
    func hit(_ point: CGPoint) -> Int { top }
    func window(_ id: Int) -> Window? { shown?.id == id ? shown : nil }
    func ours(_ pid: Int) -> Bool { bundle }
    func post(_ type: CGEventType, _ point: CGPoint) -> Bool {
        if type == .leftMouseDragged, follows {
            shown?.frame.origin.x += point.x - last.x
            shown?.frame.origin.y += point.y - last.y
        }
        last = point
        posted.append(type)
        return true
    }
    func pause(_ seconds: Double) { pauses += 1; change(self) }
}

func selftest() -> Bool {
    let home = CGRect(x: 0, y: 30, width: 1440, height: 900)
    var ok = true
    func expect(_ name: String, _ code: String, drag: Bool = false, still: Bool = false, _ events: Int, moved: [Int]? = nil, _ set: (StandIn) -> Void) {
        let s = StandIn()
        set(s)
        let r = gesture(s, Request(window: Window(id: 5, pid: 7, frame: home), x: 100, y: 20, by: drag ? CGSize(width: 60, height: 40) : nil, still: still))
        let downs = s.posted.filter { $0 == .leftMouseDown }.count, ups = s.posted.filter { $0 == .leftMouseUp }.count
        let got = r["code"] as? String ?? ""
        let x = r["movedX"] as? Int ?? -1, y = r["movedY"] as? Int ?? -1
        var good = got == code
        if s.posted.count != events || downs != ups || downs > 1 { good = false }
        if downs > 0, s.posted.last != CGEventType.leftMouseUp { good = false }
        if let moved, moved != [x, y] { good = false }
        if !good { ok = false }
        print("{\"code\":\"MOUSE_SELFTEST\",\"name\":\"\(name)\",\"ok\":\(good)}")
    }
    func later(_ n: Int, _ f: @escaping (StandIn) -> Void) -> (StandIn) -> Void {
        return { (s: StandIn) -> Void in
            s.change = { (now: StandIn) -> Void in if now.pauses == n { f(now) } }
        }
    }
    expect("click", "OK", 3, moved: [0, 0]) { _ in }
    expect("click_moves_window", "OK", 3, moved: [3, 0], later(2) { $0.shown?.frame.origin.x = 3 })
    expect("drag", "OK", drag: true, 15, moved: [60, 40]) { $0.follows = true }
    expect("drag_without_effect", "OK", drag: true, 15, moved: [0, 0]) { _ in }
    expect("denied", "NOT_ALLOWED", 0) { $0.allowed = false }
    expect("other_program", "WRONG_WINDOW", 0) { $0.bundle = false }
    expect("other_pid", "WRONG_WINDOW", 0) { $0.shown?.pid = 8 }
    expect("window_gone", "WRONG_WINDOW", 0) { $0.shown = nil }
    expect("other_place", "WINDOW_MOVED", 0) { $0.shown?.frame.origin.x = 1 }
    expect("overlay", "COVERED", 0) { $0.top = 99 }
    // Between the first check and the press.
    expect("denied_late", "NOT_ALLOWED", 1, later(1) { $0.allowed = false })
    expect("overlay_late", "COVERED", 1, later(1) { $0.top = 99 })
    expect("moved_late", "WINDOW_MOVED", 1, later(1) { $0.shown?.frame.origin.y = 31 })
    expect("other_app_late", "NOT_IN_FRONT", 1, later(1) { $0.front.pid = 8 })
    expect("other_window_late", "NOT_IN_FRONT", 1, later(1) { $0.front.window = 6 })
    expect("prompt_late", "SYSTEM_PROMPT", 1, later(1) { $0.prompts = 1 })
    // With the button down. It is released at once and nothing follows.
    expect("overlay_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.top = 99 })
    expect("other_app_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.front.pid = 8 })
    expect("window_gone_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.shown = nil })
    expect("wrong_way_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.shown?.frame.origin.x = -9 })
    expect("denied_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.allowed = false })
    expect("other_program_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.bundle = false })
    expect("prompt_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.prompts = 1 })
    expect("still_window_moves", "LOST_DURING_DRAG", drag: true, still: true, 4) { $0.follows = true }
    expect("still_window_stays", "OK", drag: true, still: true, 15, moved: [0, 0]) { _ in }
    expect("stopped_in_drag", "LOST_DURING_DRAG", drag: true, 6, later(5) { $0.stopAsked = true })
    expect("window_gone_after_click", "WINDOW_LOST", 3, later(3) { $0.shown = nil })
    expect("other_app_after_click", "NOT_IN_FRONT_AFTER", 3, later(3) { $0.front.pid = 8 })
    return ok
}

func finish(_ facts: [String: Any]) -> Never {
    print(String(data: try! JSONSerialization.data(withJSONObject: facts), encoding: .utf8)!)
    exit(0)
}
let args = Array(CommandLine.arguments.dropFirst())
if args == ["selftest"] { exit(selftest() ? 0 : 1) }
guard ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true" else { finish(["code": "NOT_A_RUNNER"]) }
if args == ["allowed"] { finish(["code": "MOUSE", "allowed": CGPreflightPostEventAccess()]) }
let n = args.compactMap { Int($0) }
guard n.count == args.count, [8, 10, 11].contains(n.count), n.count < 11 || n[10] == 1 else { finish(["code": "BAD_REQUEST"]) }
let request = Request(
    window: Window(id: n[0], pid: n[1], frame: CGRect(x: n[2], y: n[3], width: n[4], height: n[5])),
    x: Double(n[6]), y: Double(n[7]), by: n.count >= 10 ? CGSize(width: n[8], height: n[9]) : nil, still: n.count == 11)
finish(gesture(RealScreen(), request))
