// record <window> <file> <ready file> <seconds> <pid>. Captures one My Code window with its title bar at 15 pictures a second.
import AVFoundation
import AppKit
import CoreMedia
import ScreenCaptureKit

final class Frames: NSObject, SCStreamOutput {
    let queue = DispatchQueue(label: "window.capture")
    var latest: CVPixelBuffer?
    var count = 0
    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, sample.isValid, let buffer = sample.imageBuffer,
              let info = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let status = info.first?[.status] as? Int, status == SCFrameStatus.complete.rawValue else { return }
        latest = buffer
        count += 1
    }
}

@main struct Recorder {
    static func main() async throws {
        let args = CommandLine.arguments
        await MainActor.run { _ = NSApplication.shared }
        guard CGPreflightScreenCaptureAccess() else { fatalError("Screen capture is not allowed here") }
        let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: true)
        guard let window = content.windows.first(where: { $0.windowID == UInt32(args[1]) && $0.owningApplication?.processID == pid_t(args[5]) }) else { fatalError("No window") }
        let filter = SCContentFilter(desktopIndependentWindow: window)
        let config = SCStreamConfiguration()
        let scale = CGFloat(filter.pointPixelScale)
        config.width = Int(window.frame.width * scale / 2) * 2
        config.height = Int(window.frame.height * scale / 2) * 2
        config.ignoreShadowsSingleWindow = true
        config.minimumFrameInterval = CMTime(value: 1, timescale: 60)
        config.queueDepth = 8
        config.pixelFormat = kCVPixelFormatType_32BGRA
        config.showsCursor = true
        let frames = Frames()
        let stream = SCStream(filter: filter, configuration: config, delegate: nil)
        try stream.addStreamOutput(frames, type: .screen, sampleHandlerQueue: frames.queue)
        let writer = try AVAssetWriter(outputURL: URL(fileURLWithPath: args[2]), fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: config.width, AVVideoHeightKey: config.height,
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 24_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]
        ])
        input.expectsMediaDataInRealTime = true
        let pixels = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
        writer.add(input)
        guard writer.startWriting() else { fatalError("No encoder") }
        writer.startSession(atSourceTime: .zero)
        try await stream.startCapture()
        for _ in 0..<200 where frames.queue.sync(execute: { frames.latest == nil }) { try await Task.sleep(nanoseconds: 25_000_000) }
        let clock = ContinuousClock(), start = clock.now
        try Data().write(to: URL(fileURLWithPath: args[3]))
        let total = Int(Double(args[4])! * 15)
        var written = 0
        var end = 0
        for i in 0..<total {
            if FileManager.default.fileExists(atPath: args[3] + ".stop") && written > 0 { break }
            end = i + 1
            try await clock.sleep(until: start.advanced(by: .seconds(Double(i) / 15)), tolerance: .zero)
            guard input.isReadyForMoreMediaData, let image = frames.queue.sync(execute: { frames.latest }) else { continue }
            guard pixels.append(image, withPresentationTime: CMTime(value: Int64(i), timescale: 15)) else { fatalError("Frame rejected") }
            written += 1
        }
        try await stream.stopCapture()
        writer.endSession(atSourceTime: CMTime(value: Int64(end), timescale: 15))
        input.markAsFinished()
        await writer.finishWriting()
        guard writer.status == .completed else { fatalError("Not written") }
        print("recorded \(written) of \(total), window delivered \(frames.count), \(config.width)x\(config.height)")
    }
}
