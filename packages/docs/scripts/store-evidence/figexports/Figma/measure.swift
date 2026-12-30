import Cocoa

// For the synthetic storefront on a dedicated, frontmost Chrome design tab.
func attr(_ el: AXUIElement, _ key: String) -> AnyObject? {
    var result: CFTypeRef?
    AXUIElementCopyAttributeValue(el, key as CFString, &result)
    return result
}

func exportButton(_ el: AXUIElement, _ depth: Int = 0, _ inDesign: Bool = false) -> AXUIElement? {
    guard depth < 52 else { return nil }
    let role = attr(el, "AXRole") as? String ?? ""
    var active = inDesign
    if role == "AXWebArea" {
        guard let url = attr(el, "AXURL") as? URL, url.host == "www.figma.com",
              url.path.hasPrefix("/design/") else { return nil }
        active = true
    }
    if active && role == "AXButton" && attr(el, "AXTitle") as? String == "Export 0000Storefront27" {
        return el
    }
    for child in attr(el, "AXChildren") as? [AXUIElement] ?? [] {
        if let button = exportButton(child, depth+1, active) { return button }
    }
    return nil
}

guard CommandLine.arguments.count == 2, let ext = CommandLine.arguments.last,
      ["png", "svg", "jpg", "pdf"].contains(ext),
      let app = NSWorkspace.shared.frontmostApplication,
      app.bundleIdentifier == "com.google.Chrome" else { exit(1) }
let root = AXUIElementCreateApplication(app.processIdentifier)
let destination = NSHomeDirectory() + "/Downloads/0000Storefront27." + ext
guard !FileManager.default.fileExists(atPath: destination),
      let button = exportButton(root), attr(button, "AXEnabled") as? Bool == true,
      AXUIElementSetAttributeValue(button, kAXFocusedAttribute as CFString, kCFBooleanTrue) == .success else { exit(1) }
usleep(150000)
guard attr(button, "AXFocused") as? Bool == true && app.isActive else { exit(1) }
let start = ProcessInfo.processInfo.systemUptime
for down in [true, false] {
    let event = CGEvent(keyboardEventSource: nil, virtualKey: 49, keyDown: down)!
    event.postToPid(app.processIdentifier)
}
while ProcessInfo.processInfo.systemUptime - start < 8 {
    let complete = FileManager.default.fileExists(atPath: destination)
    usleep(500)
    let elapsed = (ProcessInfo.processInfo.systemUptime - start) * 1000
    if complete { print(ext, elapsed); exit(0) }
}
exit(2)
