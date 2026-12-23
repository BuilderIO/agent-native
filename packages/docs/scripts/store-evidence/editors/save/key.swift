import AppKit
import Foundation

let args = CommandLine.arguments
let url = URL(fileURLWithPath: args[1])
let root = args[2]
let file = args[3]
let config = NSWorkspace.OpenConfiguration()
config.activates = true
config.hides = false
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
  let content = try! Data(contentsOf: URL(fileURLWithPath:control))
  func keys(_ code: CGKeyCode, _ flags: CGEventFlags = []) {
    guard !terminated(), NSRunningApplication(processIdentifier:pid)?.bundleIdentifier == Bundle(url:url)?.bundleIdentifier else {return}
    for down in [true,false] {
      let key=CGEvent(keyboardEventSource:nil, virtualKey:code,keyDown:down)!
      key.flags=flags; if code==0 {var character:UniChar=97;key.keyboardSetUnicodeString(stringLength:1,unicodeString:&character)}
      key.postToPid(pid)
    }
  }
  usleep(3300000)
  if url.lastPathComponent=="Zed.app" {keys(36); usleep(650000)}
  var expected=content
  var complete = true
  for i in 0..<12 {
    let t=ProcessInfo.processInfo.systemUptime
    keys(0); usleep(5000); keys(1,.maskCommand)
    expected.insert(97,at:0)
    while ProcessInfo.processInfo.systemUptime-t<3 {
      var st=stat()
      if stat(file,&st)==0 && st.st_size==expected.count {break}
      usleep(1000)
    }
    let ms=1000*(ProcessInfo.processInfo.systemUptime-t)
    let found=try! Data(contentsOf:URL(fileURLWithPath:file))
    print(i,ms,found==expected,found.count)
    if found != expected {complete=false;break}
    usleep(400000)
  }
  if !terminated() {kill(pid,SIGTERM)}
  for _ in 0..<50 { if terminated(){break};usleep(20000) }
  if !terminated(){kill(pid,SIGKILL);usleep(200000)}
  exit(complete && terminated() ? 0 : 1)
}
RunLoop.main.run()
