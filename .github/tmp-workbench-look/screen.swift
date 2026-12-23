// Gives this disposable Mac's screen room for a 1440 by 900 window, when a mode it already offers has it.
import CoreGraphics

let display = CGMainDisplayID()
func fits(_ mode: CGDisplayMode) -> Bool { mode.width >= 1600 && mode.height >= 1000 }
if let now = CGDisplayCopyDisplayMode(display), !fits(now) {
  let modes = (CGDisplayCopyAllDisplayModes(display, nil) as? [CGDisplayMode] ?? [])
    .filter { fits($0) && $0.isUsableForDesktopGUI() }
  if let mode = modes.min(by: { $0.width * $0.height < $1.width * $1.height }) {
    var config: CGDisplayConfigRef?
    if CGBeginDisplayConfiguration(&config) == .success {
      CGConfigureDisplayWithDisplayMode(config, display, mode, nil)
      CGCompleteDisplayConfiguration(config, .forSession)
    }
  }
}
let mode = CGDisplayCopyDisplayMode(display)
print("{\"code\":\"SCREEN\",\"width\":\(mode?.width ?? 0),\"height\":\(mode?.height ?? 0),\"pixels\":\(mode?.pixelWidth ?? 0)}")
