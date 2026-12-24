import AppKit
// Picks a sharp or at least roomy screen size on a disposable GitHub Mac.
guard ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] == "true" else { exit(1) }
let id = CGMainDisplayID()
let all = CGDisplayCopyAllDisplayModes(id, [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary) as? [CGDisplayMode] ?? []
for m in all { print(m.width, m.height, m.pixelWidth, m.pixelHeight, m.isUsableForDesktopGUI()) }
let usable = all.filter { $0.isUsableForDesktopGUI() && $0.width >= 1280 && $0.height >= 900 }
let best = usable.filter { $0.pixelWidth == 2 * $0.width }.min { $0.width < $1.width } ?? usable.min { $0.width * $0.height < $1.width * $1.height }
guard let best else { print("no larger mode"); exit(0) }
var config: CGDisplayConfigRef?
CGBeginDisplayConfiguration(&config)
CGConfigureDisplayWithDisplayMode(config, id, best, nil)
print("set", best.width, best.height, best.pixelWidth, CGCompleteDisplayConfiguration(config, .permanently).rawValue)
