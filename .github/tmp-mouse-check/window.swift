// A plain window that counts what the mouse does in it. The strip along its top moves the window, as in the real app.
// Arguments: the file that it keeps its facts in.
import AppKit

let file = URL(fileURLWithPath: CommandLine.arguments[1])

final class Canvas: NSView {
    var downs = 0, ups = 0, drags = 0, held = 0, strips = 0
    override var isFlipped: Bool { true }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func draw(_ dirtyRect: NSRect) {
        (downs % 2 == 0 ? NSColor.systemIndigo : NSColor.systemTeal).setFill()
        bounds.fill()
        NSColor.darkGray.setFill()
        NSRect(x: 0, y: 0, width: bounds.width, height: 40).fill()
    }
    override func mouseDown(with event: NSEvent) {
        if convert(event.locationInWindow, from: nil).y < 40 {
            strips += 1
            window?.performDrag(with: event)
        } else {
            downs += 1
        }
        needsDisplay = true
        save()
    }
    override func mouseDragged(with event: NSEvent) {
        drags += 1
        if NSEvent.pressedMouseButtons & 1 == 1 { held += 1 }
        save()
    }
    override func mouseUp(with event: NSEvent) { ups += 1; save() }
    func save() {
        guard let window, let screen = NSScreen.screens.first else { return }
        let f = window.frame
        let facts: [String: Int] = [
            "id": window.windowNumber, "x": Int(f.minX), "y": Int(screen.frame.height - f.maxY),
            "width": Int(f.width), "height": Int(f.height),
            "downs": downs, "ups": ups, "drags": drags, "held": held, "strips": strips,
        ]
        try? JSONSerialization.data(withJSONObject: facts).write(to: file, options: .atomic)
    }
}
final class Plain: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let window = Plain(contentRect: NSRect(x: 60, y: 150, width: 1440, height: 900), styleMask: .borderless, backing: .buffered, defer: false)
let canvas = Canvas(frame: NSRect(x: 0, y: 0, width: 1440, height: 900))
window.contentView = canvas
window.makeKeyAndOrderFront(nil)
app.activate(ignoringOtherApps: true)
// Also covers a move that ends without another event.
Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { _ in canvas.save() }
// It never outlives its test.
Timer.scheduledTimer(withTimeInterval: 115, repeats: false) { _ in exit(0) }
app.run()
