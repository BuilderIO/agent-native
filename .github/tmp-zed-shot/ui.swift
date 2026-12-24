import AVFoundation
import AppKit
import ScreenCaptureKit

// ui <pid> <executable> <script>. Works on one My Editor only, on a disposable GitHub Mac. One command per line.
// Points count from the window's top left. Any surprise ends the run.
let args = CommandLine.arguments
let pid = args.count == 4 ? Int32(args[1]) ?? 0 : 0
func fail(_ reason: String) -> Never { print("ui:", reason); exit(1) }
guard ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true",
      let app = NSRunningApplication(processIdentifier: pid), app.bundleIdentifier == "com.agentnative.myeditor",
      app.executableURL?.resolvingSymlinksInPath().path == URL(fileURLWithPath: args[2]).resolvingSymlinksInPath().path
else { fail("not My Editor") }

func spin(_ s: Double) { RunLoop.current.run(until: Date(timeIntervalSinceNow: s)) }
func list() -> [[String: Any]] {
    CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
}
func frame(_ w: [String: Any]) -> CGRect { CGRect(dictionaryRepresentation: w[kCGWindowBounds as String] as! CFDictionary) ?? .zero }
func window() -> (id: Int, frame: CGRect)? {
    let all = list().filter { $0[kCGWindowOwnerPID as String] as? Int32 == pid && $0[kCGWindowLayer as String] as? Int == 0 && frame($0).width >= 400 }
    return all.first.map { ($0[kCGWindowNumber as String] as? Int ?? 0, frame($0)) }
}
let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter", "universalAccessAuthWarn", "Problem Reporter"]
func calm() {
    for w in list() where system.contains(w[kCGWindowOwnerName as String] as? String ?? "") && frame(w).width >= 100 && frame(w).height >= 60 {
        fail("macOS asks something: \(w[kCGWindowOwnerName as String] ?? "")")
    }
    guard !app.isTerminated else { fail("My Editor ended") }
    // The Open panel belongs to a helper, but My Editor stays the active app.
    guard NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else { fail("not in front") }
}
let codes: [Character: CGKeyCode] = [
    "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12, "w": 13, "e": 14, "r": 15, "y": 16, "t": 17,
    "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23, "9": 25, "7": 26, "-": 27, "8": 28, "0": 29, "o": 31, "u": 32, "i": 34, "p": 35, "l": 37,
    "j": 38, "k": 40, ",": 43, "/": 44, "n": 45, "m": 46, ".": 47, " ": 49, "_": 27, ":": 41,
]
let names: [String: CGKeyCode] = ["return": 36, "tab": 48, "escape": 53, "down": 125, "up": 126, "right": 124]
func press(_ code: CGKeyCode, _ flags: CGEventFlags, _ text: String? = nil) {
    calm()
    for down in [true, false] {
        guard let e = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down) else { fail("no key") }
        e.flags = flags
        if let text { let u = Array(text.utf16); e.keyboardSetUnicodeString(stringLength: u.count, unicodeString: u) }
        e.post(tap: .cghidEventTap)
        spin(0.02)
    }
}
func mouse(_ type: CGEventType, _ p: CGPoint) {
    guard let e = CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: p, mouseButton: .left) else { fail("no mouse") }
    e.setIntegerValueField(.mouseEventClickState, value: 1)
    e.post(tap: .cghidEventTap)
}
var at = CGPoint(x: 600, y: 400)
func ease(_ t: Double) -> Double { t * t * (3 - 2 * t) }
// While filming, everything happens 4 times slower: one step for each picture of the finished clip.
let slow = 4.0, step = slow / 30
var began: Double? = nil
func now() -> Double { CMClockGetTime(CMClockGetHostTimeClock()).seconds }
func tick() {
    guard let began else { return }
    let next = began + (((now() - began) / step).rounded(.down) + 1) * step
    while now() < next { spin(0.004) }
}
// Speeds up in the first tenth, slows down in the last tenth, and stays even in between.
func even(_ t: Double) -> Double {
    let r = 0.1, v = 1 / (1 - r)
    return t < r ? v * t * t / (2 * r) : t > 1 - r ? 1 - v * (1 - t) * (1 - t) / (2 * r) : v * (t - r / 2)
}
func glide(_ to: CGPoint, _ seconds: Double, _ type: CGEventType = .mouseMoved) {
    if began != nil {
        let from = at, steps = max(1, Int((seconds * 30).rounded()))
        for i in 1...steps {
            tick()
            let k = even(Double(i) / Double(steps))
            at = CGPoint(x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k)
            mouse(type, at)
        }
        return
    }
    let from = at, start = Date()
    while true {
        let t = min(1, Date().timeIntervalSince(start) / max(seconds, 0.001)), k = ease(t)
        at = CGPoint(x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k)
        mouse(type, at)
        if t >= 1 { return }
        spin(0.012)
    }
}
func point(_ x: String, _ y: String) -> CGPoint {
    guard let w = window(), let x = Double(x), let y = Double(y) else { fail("no window") }
    return CGPoint(x: w.frame.minX + x, y: w.frame.minY + y)
}
func capture(_ path: String) -> NSBitmapImageRep {
    guard let w = window() else { fail("no window") }
    let task = Process()
    task.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
    task.arguments = ["-x", "-o", "-l\(w.id)", path]
    try? task.run()
    task.waitUntilExit()
    guard let data = try? Data(contentsOf: URL(fileURLWithPath: path)), let image = NSBitmapImageRep(data: data) else { fail("no picture") }
    return image
}
/// How much of the window shows the shop's cream background, in thousandths. Nothing else in My Editor has this colour.
func cream() -> Int {
    let image = capture(NSTemporaryDirectory() + "cream.png")
    var hits = 0, all = 0
    for y in stride(from: 0, to: image.pixelsHigh, by: 4) {
        for x in stride(from: 0, to: image.pixelsWide, by: 4) {
            all += 1
            guard let c = image.colorAt(x: x, y: y) else { continue }
            let r = c.redComponent * 255, g = c.greenComponent * 255, b = c.blueComponent * 255
            if abs(r - 250) < 5, abs(g - 248) < 5, abs(b - 242) < 5 { hits += 1 }
        }
    }
    return hits * 1000 / max(all, 1)
}

// Keeps every changed frame in memory and writes the clip afterwards, so that encoding doesn't slow the app down.
// It films the screen area under the window. Filming the window itself puts a recording mark on its buttons.
final class Film: NSObject, SCStreamOutput {
    var stream: SCStream!, frames: [(CMTime, CVPixelBuffer)] = [], path = "", end = CMTime.zero
    let queue = DispatchQueue(label: "film")
    func stream(_ s: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, let info = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              info.first?[.status] as? Int == SCFrameStatus.complete.rawValue, let from = sample.imageBuffer else { return }
        var made: CVPixelBuffer?
        CVPixelBufferCreate(nil, CVPixelBufferGetWidth(from), CVPixelBufferGetHeight(from), kCVPixelFormatType_32BGRA,
                            [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &made)
        guard let to = made else { return }
        CVPixelBufferLockBaseAddress(from, .readOnly)
        CVPixelBufferLockBaseAddress(to, [])
        let a = CVPixelBufferGetBytesPerRow(from), b = CVPixelBufferGetBytesPerRow(to)
        for y in 0..<CVPixelBufferGetHeight(from) {
            memcpy(CVPixelBufferGetBaseAddress(to)! + y * b, CVPixelBufferGetBaseAddress(from)! + y * a, min(a, b))
        }
        CVPixelBufferUnlockBaseAddress(to, [])
        CVPixelBufferUnlockBaseAddress(from, .readOnly)
        // One picture for each step is enough: the last one before the next step begins.
        let time = sample.presentationTimeStamp
        if let began, let last = frames.last, ((last.0.seconds - began) / step).rounded(.down) == ((time.seconds - began) / step).rounded(.down) {
            frames.removeLast()
        }
        frames.append((time, to))
    }
    func start(_ to: String) async throws {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let area = window()?.frame, let display = content.displays.first else { fail("nothing to film") }
        path = to
        frames = []
        let c = SCStreamConfiguration()
        c.sourceRect = area
        c.width = Int(area.width)
        c.height = Int(area.height)
        c.minimumFrameInterval = CMTime(value: 1, timescale: 30)
        c.pixelFormat = kCVPixelFormatType_32BGRA
        c.showsCursor = true
        c.queueDepth = 8
        stream = SCStream(filter: SCContentFilter(display: display, excludingWindows: []), configuration: c, delegate: nil)
        try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue)
        try await stream.startCapture()
        for _ in 0..<200 where queue.sync(execute: { frames.isEmpty }) { try await Task.sleep(nanoseconds: 25_000_000) }
        queue.sync { began = frames.first?.0.seconds }
    }
    func stop() async throws {
        end = CMClockGetTime(CMClockGetHostTimeClock())
        try await stream.stopCapture()
        queue.sync {}
        guard let first = frames.first, let start = began else { fail("no frames") }
        began = nil
        try? FileManager.default.removeItem(atPath: path)
        let writer = try AVAssetWriter(outputURL: URL(fileURLWithPath: path), fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: CVPixelBufferGetWidth(first.1), AVVideoHeightKey: CVPixelBufferGetHeight(first.1),
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 40_000_000, AVVideoMaxKeyFrameIntervalKey: 30],
        ])
        let pixels = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
        writer.add(input)
        guard writer.startWriting() else { fail("no encoder") }
        writer.startSession(atSourceTime: .zero)
        var pictures: [Int: CVPixelBuffer] = [:]
        for (seen, buffer) in frames { pictures[max(0, Int(((seen.seconds - start) / step + 0.001).rounded(.down)))] = buffer }
        for (slot, buffer) in pictures.sorted(by: { $0.key < $1.key }) {
            let time = CMTime(value: CMTimeValue(slot), timescale: 30)
            while !input.isReadyForMoreMediaData { try await Task.sleep(nanoseconds: 5_000_000) }
            guard pixels.append(buffer, withPresentationTime: time) else { fail("frame \(slot) refused: \(writer.error?.localizedDescription ?? "")") }
        }
        writer.endSession(atSourceTime: CMTime(value: CMTimeValue(((end.seconds - start) / step).rounded(.down)), timescale: 30))
        input.markAsFinished()
        await writer.finishWriting()
        guard writer.status == .completed else { fail("clip not written") }
        print("frames", frames.count, "seconds", (end - first.0).seconds)
        frames = []
    }
}
func wait(_ work: @escaping () async throws -> Void) {
    var done = false
    Task { do { try await work() } catch { fail("film \((error as NSError).code)") }; done = true }
    while !done { spin(0.02) }
}

_ = NSApplication.shared
let film = Film()
guard let script = try? String(contentsOfFile: args[3], encoding: .utf8) else { fail("no script") }
for line in script.split(separator: "\n").map(String.init) {
    let w = line.split(separator: " ", maxSplits: 1).map(String.init), rest = w.count > 1 ? w[1] : ""
    let p = rest.split(separator: " ").map(String.init)
    switch w[0] {
    case "front":
        for _ in 0..<600 where window() == nil { if app.isTerminated { fail("My Editor ended") }; spin(0.1) }
        guard window() != nil else { fail("no window") }
        app.activate(options: [.activateAllWindows])
        for _ in 0..<100 where NSWorkspace.shared.frontmostApplication?.processIdentifier != pid { spin(0.1) }
        calm()
    case "active": // Someone else brings it to the front.
        for _ in 0..<100 where NSWorkspace.shared.frontmostApplication?.processIdentifier != pid { spin(0.1) }
        calm()
        print("active")
    case "windows":
        print("screen", NSScreen.main?.frame ?? .zero, NSScreen.main?.backingScaleFactor ?? 0)
        for x in list() where frame(x).width > 60 { print(x[kCGWindowOwnerName as String] ?? "", x[kCGWindowLayer as String] ?? "", frame(x)) }
    case "wait": spin(Double(rest)! / 1000 * (began == nil ? 1 : slow))
    case "key":
        var flags: CGEventFlags = []
        if p.contains("cmd") { flags.insert(.maskCommand) }
        if p.contains("shift") { flags.insert(.maskShift) }
        if p.contains("ctrl") { flags.insert(.maskControl) }
        guard let code = names[p.last!] ?? codes[Character(p.last!)] else { fail("unknown key") }
        press(code, flags)
    case "type":
        for (i, c) in rest.enumerated() {
            let low = Character(c.lowercased())
            press(codes[low] ?? 0, c.isUppercase || c == "_" || c == ":" ? .maskShift : [], String(c))
            spin([0.05, 0.09, 0.06, 0.11, 0.04][i % 5])
        }
    case "move": glide(point(p[0], p[1]), Double(p[2])! / 1000)
    case "click":
        glide(point(p[0], p[1]), 0.35); spin(0.1); calm()
        mouse(.leftMouseDown, at); spin(0.06); mouse(.leftMouseUp, at)
    case "tap": calm(); tick(); mouse(.leftMouseDown, at); spin(0.06); tick(); mouse(.leftMouseUp, at)
    case "down": calm(); mouse(.leftMouseDown, at); spin(0.05)
    case "drag": glide(point(p[0], p[1]), Double(p[2])! / 1000, .leftMouseDragged)
    case "up": mouse(.leftMouseUp, at)
    case "size": // Drags the bottom right corner.
        guard let f = window()?.frame else { fail("no window") }
        glide(CGPoint(x: f.maxX - 2, y: f.maxY - 2), 0.4); spin(0.2); calm()
        mouse(.leftMouseDown, at); spin(0.1)
        glide(CGPoint(x: f.minX + Double(p[0])! - 2, y: f.minY + Double(p[1])! - 2), 1, .leftMouseDragged); spin(0.2)
        mouse(.leftMouseUp, at); spin(0.5)
        print("window", window()?.frame ?? .zero)
    case "shot": _ = capture(rest)
    case "cream": print("cream", cream())
    case "until": // until shown|gone <seconds>
        let end = Date(timeIntervalSinceNow: Double(p[1])!)
        while (cream() > 30) != (p[0] == "shown") { if Date() > end { fail("picture not \(p[0])") }; spin(0.1) }
        print(rest, Date().timeIntervalSince1970)
    case "film": wait { try await film.start(rest) }
    case "cut": wait { try await film.stop() }
    case "quit":
        guard app.terminate() else { fail("quit refused") }
        for _ in 0..<200 where !app.isTerminated { spin(0.1) }
        guard app.isTerminated else { fail("did not quit") }
    default: fail("unknown command \(w[0])")
    }
}
