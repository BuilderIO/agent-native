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
guard
  !NSWorkspace.shared.runningApplications.contains(where: {
    $0.bundleIdentifier == Bundle(url:url)?.bundleIdentifier
  })
else {
  print("Editor already running")
  exit(1)
}

func accessed(_ path: String) -> Bool {
 var info = stat()
 guard stat(path, &info) == 0 else { fatalError("file disappeared") }
 return info.st_atimespec.tv_sec > 1_100_000_000
}
let control = root + "/Control.txt"
guard !accessed(file), !accessed(control) else { fatalError("uncontrolled read") }
let start = ProcessInfo.processInfo.systemUptime

NSWorkspace.shared.openApplication(at: url, configuration: config) { app, error in
  guard let app = app else {
    print(error!)
    exit(1)
  }


  let pid=app.processIdentifier
  guard pid > 0 else { exit(1) }
  func terminated() -> Bool { kill(pid,0) != 0 && errno == ESRCH }
  var focus = false
  var elapsed: Double?
  while ProcessInfo.processInfo.systemUptime - start < 10 {
    if accessed(file) { elapsed = 1000*(ProcessInfo.processInfo.systemUptime - start); break }
    if NSWorkspace.shared.frontmostApplication?.processIdentifier == pid || terminated() || accessed(control) { break }
    usleep(2000)
  }
  for _ in 0..<80 {
    if NSWorkspace.shared.frontmostApplication?.processIdentifier == pid { focus = true; break }
    if terminated() { break }
    usleep(5000)
  }
  let clean = !accessed(control)
  let alive = !terminated()
  if alive { kill(pid, SIGTERM) }
  for _ in 0..<50 {
    if terminated() { break }
    usleep(20000)
  }
  if !terminated() { kill(pid,SIGKILL); usleep(200000) }
  print(pid, elapsed ?? -1, focus, clean, alive, terminated())
  exit(elapsed != nil && !focus && clean && alive && terminated() ? 0 : 1)
}
RunLoop.main.run()
