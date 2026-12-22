import AppKit
import Carbon

let parent = getppid()
let args = CommandLine.arguments
guard parent > 1, args.count == 3, let processID = pid_t(args[1]), processID > 1,
      let running = NSRunningApplication(processIdentifier: processID),
      running.bundleIdentifier == "com.mitchellh.ghostty",
      running.bundleURL?.standardizedFileURL.path == args[2],
      AXIsProcessTrusted() else { exit(1) }

let target = running
let pid = processID
let application = AXUIElementCreateApplication(pid)
func attribute(_ node: AXUIElement, _ key: String) -> CFTypeRef? {
    var value: CFTypeRef?
    AXUIElementCopyAttributeValue(node, key as CFString, &value)
    return value
}

func element(_ node: AXUIElement, _ key: String) -> AXUIElement? {
    guard let value = attribute(node, key), CFGetTypeID(value) == AXUIElementGetTypeID() else { return nil }
    return (value as! AXUIElement)
}

var history: [AXUIElement: [AXUIElement]] = [:]
func update(toggle: Bool = false) {
    guard !target.isTerminated, NSWorkspace.shared.frontmostApplication == target,
          let window = element(application, kAXFocusedWindowAttribute),
          let children = attribute(window, kAXChildrenAttribute) as? [AXUIElement],
          let group = children.first(where: { attribute($0, kAXRoleAttribute) as? String == kAXTabGroupRole }),
          let selected = element(group, kAXValueAttribute),
          let tabs = attribute(group, kAXTabsAttribute) as? [AXUIElement],
          tabs.contains(selected) else {
        return
    }

    // AppKit creates a new window per tab. Its tab bar and buttons keep their identity across switches.
    let live = Set(tabs)
    let previous = (tabs.count == 2 ? tabs : history[group] ?? [])
        .filter { $0 != selected && live.contains($0) }
    history[group] = [selected] + previous
    if toggle, let destination = previous.first, NSWorkspace.shared.frontmostApplication == target {
        AXUIElementPerformAction(destination, kAXPressAction as CFString)
    }
}

let modifiers: CGEventFlags = [.maskControl, .maskCommand, .maskShift, .maskAlternate]
// Target the isolated process only. Never install a session-wide keyboard hook.
let tap: CFMachPort? = CGEvent.tapCreateForPid(pid: pid, place: .headInsertEventTap, options: .defaultTap,
    eventsOfInterest: 1 << CGEventType.keyDown.rawValue, callback: { _, type, event, _ in
        if type == .tapDisabledByTimeout {
            if let tap = tap { CGEvent.tapEnable(tap: tap, enable: true) }
        } else if type == .keyDown && event.flags.intersection(modifiers) == .maskCommand &&
                    event.getIntegerValueField(.keyboardEventKeycode) == kVK_ANSI_B {
            if event.getIntegerValueField(.keyboardEventAutorepeat) == 0 {
                DispatchQueue.main.async { update(toggle: true) }
            }
            return nil
        }
        return Unmanaged.passUnretained(event)
    }, userInfo: nil)
guard let keyTap = tap else { exit(3) }
CFRunLoopAddSource(CFRunLoopGetMain(), CFMachPortCreateRunLoopSource(nil, keyTap, 0), .commonModes)
var observer: AXObserver?
guard AXObserverCreate(pid, { _, node, name, _ in
    if name as String == kAXUIElementDestroyedNotification {
        history.removeValue(forKey: node)
    } else {
        update()
    }
}, &observer) == .success, let watcher = observer else { exit(2) }
for name in [kAXMainWindowChangedNotification, kAXApplicationActivatedNotification,
             kAXUIElementDestroyedNotification] {
    let result = AXObserverAddNotification(watcher, application, name as CFString, nil)
    if name == kAXMainWindowChangedNotification && result != .success { exit(4) }
}
CFRunLoopAddSource(CFRunLoopGetMain(), AXObserverGetRunLoopSource(watcher), .commonModes)
let exits = [pid, parent].map { id in
    let source = DispatchSource.makeProcessSource(identifier: id, eventMask: .exit, queue: .main)
    source.setEventHandler { exit(0) }
    source.resume()
    return source
}
guard !target.isTerminated, getppid() == parent else { exit(0) }
update()
FileHandle.standardOutput.write(Data("ready\n".utf8))
RunLoop.main.run()
