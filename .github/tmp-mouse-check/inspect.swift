// Reads facts about one window or one finished clip. It opens nothing, presses nothing and prints no titles.
import AVFoundation
import AppKit

func output(_ facts: [String: Any]) throws {
    print(String(data: try JSONSerialization.data(withJSONObject: facts), encoding: .utf8)!)
}

@main struct Inspect {
    static func main() async throws {
        let args = CommandLine.arguments
        if args[1] == "clip" {
            let asset = AVURLAsset(url: URL(fileURLWithPath: args[2]))
            let video = try await asset.loadTracks(withMediaType: .video)
            let audio = try await asset.loadTracks(withMediaType: .audio)
            let size = try await video.first?.load(.naturalSize) ?? .zero
            try output([
                "width": Int(size.width), "height": Int(size.height), "video": video.count, "audio": audio.count,
                "seconds": try await asset.load(.duration).seconds,
            ])
            return
        }
        let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as! [[String: Any]]
        func frame(_ w: [String: Any]) -> CGRect {
            CGRect(dictionaryRepresentation: w[kCGWindowBounds as String] as! CFDictionary) ?? .zero
        }
        let shown = list.filter {
            frame($0).width >= 100 && frame($0).height >= 60 && ($0[kCGWindowAlpha as String] as? Double ?? 1) > 0
        }
        // Programs that show macOS's own permission, password and problem boxes.
        let system = ["SecurityAgent", "CoreServicesUIAgent", "authorizationhost", "UserNotificationCenter",
                      "universalAccessAuthWarn", "Problem Reporter"]
        let prompts = shown.filter { system.contains($0[kCGWindowOwnerName as String] as? String ?? "") }.count
        guard args[1] == "window" else { return try output(["prompts": prompts]) }
        let window = shown.first { ($0[kCGWindowNumber as String] as? Int) == Int(args[2]) }
        let pid = window?[kCGWindowOwnerPID as String] as? Int ?? 0
        let app = NSRunningApplication(processIdentifier: pid_t(pid))
        try output([
            "prompts": prompts, "pid": pid, "bundle": app?.bundleIdentifier ?? "",
            "path": app?.executableURL?.resolvingSymlinksInPath().path ?? "",
            "width": Int(window.map(frame)?.width ?? 0), "height": Int(window.map(frame)?.height ?? 0),
            "windows": shown.filter { ($0[kCGWindowOwnerPID as String] as? Int) == pid }.count,
        ])
    }
}
