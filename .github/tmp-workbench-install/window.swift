import AppKit
import CoreGraphics

let args = CommandLine.arguments
func windows() -> [[String: Any]] {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        fatalError("Could not inspect this runner's window session")
    }
    return list
}

if args[1] == "pane" {
    // The chat pane's left edge: one line of a single color down the right half of the window's picture.
    // Prints the pane's width in points, or 0 without exactly one such line. It reads only this file.
    guard let data = NSData(contentsOfFile: args[2]), let picture = NSBitmapImageRep(data: data as Data) else {
        fatalError("No picture")
    }
    let (w, h) = (picture.pixelsWide, picture.pixelsHigh)
    let scale = max(1, w / 1024)
    let rows = Array(stride(from: h * 12 / 100, to: h * 92 / 100, by: 4 * scale))
    func color(_ x: Int, _ y: Int) -> [Int] {
        var c = [Int](repeating: 0, count: 5)
        picture.getPixel(&c, atX: x, y: y)
        return c
    }
    let edges = (w / 2..<w - 60 * scale).filter { x in
        let line = color(x, rows[0])
        let same = { (at: Int) in rows.filter { color(at, $0) == line }.count * 100 / rows.count }
        return same(x) >= 93 && same(x - 2 * scale) <= 7 && same(x + 2 * scale) <= 7
    }
    print(edges.count == 1 ? (w - edges[0]) / scale : 0)
} else if args[1] == "watch" {
    // Observe only. Never interact with a credentials prompt.
    var observed = false
    func report(_ result: String) {
        try! result.write(toFile: args[2], atomically: true, encoding: .utf8)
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
    let pid = Int32(args[2])!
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
        }
    }
}
