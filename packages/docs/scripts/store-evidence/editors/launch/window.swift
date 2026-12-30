import AppKit
import Foundation

let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1])
let root = args[2]
let file = args[3]
let config = NSWorkspace.OpenConfiguration()
config.activates = false
config.hides = true
config.createsNewApplicationInstance = true
config.addsToRecentItems = false
config.environment = [
  "HOME": root, "CFFIXED_USER_HOME": root, "XDG_CONFIG_HOME": root + "/.config",
  "XDG_DATA_HOME": root + "/.local/share", "XDG_CACHE_HOME": root + "/.cache", "ZED_DEV": "0",
  "ZED_DISABLE_AUTO_UPDATE": "1", "TMPDIR": root + "/",
]
config.arguments = Array(args.dropFirst(4)) + [file]
guard CGPreflightScreenCaptureAccess() else {
  print("Window title access needed")
  exit(1)
}
guard
  !NSWorkspace.shared.runningApplications.contains(where: {
    $0.bundleURL?.resolvingSymlinksInPath() == url.resolvingSymlinksInPath()
  })
else {
  print("Editor already running")
  exit(1)
}
let start = ProcessInfo.processInfo.systemUptime

NSWorkspace.shared.openApplication(at: url, configuration: config) { app, error in
  guard let app = app else {
    print(error!)
    exit(1)
  }

  var pid = app.processIdentifier
  var names = Set<String>()
  var focus = false
  while ProcessInfo.processInfo.systemUptime - start < 12 {
    if NSWorkspace.shared.frontmostApplication?.bundleURL?.resolvingSymlinksInPath()
      == url.resolvingSymlinksInPath()
    {
      focus = true
      break
    }
    let windows =
      (CGWindowListCopyWindowInfo(.optionAll, kCGNullWindowID) as? [[String: Any]] ?? []).filter {
        w in
        guard let id = w["kCGWindowOwnerPID"] as? Int32, let n = w["kCGWindowName"] as? String,
          n.contains("AtlasTask"), let a = NSRunningApplication(processIdentifier: id),
          a.bundleURL?.resolvingSymlinksInPath() == url.resolvingSymlinksInPath()
        else { return false }
        pid = id
        return true
      }
    let titles = windows.compactMap { $0["kCGWindowName"] as? String }
    names.formUnion(titles)
    if titles.contains(where: { $0.contains("AtlasTask") }) { break }

    usleep(8000)
  }
  let ms = 1000 * (ProcessInfo.processInfo.systemUptime - start)
  print(pid, ms, focus, names.map { $0.contains("AtlasTask") ? "File" : String($0.prefix(22)) })
  if pid > 0 { NSRunningApplication(processIdentifier: pid)?.terminate() }
  if !app.isTerminated { app.terminate() }
  if focus || names.isEmpty { exit(1) }
  exit(0)
}
RunLoop.main.run()
