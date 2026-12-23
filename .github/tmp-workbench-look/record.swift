import AVFoundation
import CoreMedia
import ScreenCaptureKit

// Capture just the selected My Code window, including its native title bar.
// A stationary window may send no updates. Hold the last real frame until the next sample.
final class Frames: NSObject, SCStreamOutput {
    let queue = DispatchQueue(label: "window.capture")
    var latest: CVPixelBuffer?
    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, sample.isValid, let buffer = sample.imageBuffer,
              let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
              let status = attachments.first?[.status] as? Int, status == SCFrameStatus.complete.rawValue else { return }
        latest = buffer
    }
}

@main struct Recorder {
    static func main() async throws {
        let args = CommandLine.arguments
        let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: true)
        guard let window = content.windows.first(where: { $0.windowID == UInt32(args[1]) && $0.owningApplication?.bundleIdentifier == "com.agentnative.mycode" && $0.owningApplication?.processID == pid_t(args[4]) }) else {
            fatalError("Missing My Code window")
        }
        let filter = SCContentFilter(desktopIndependentWindow: window)
        let config = SCStreamConfiguration()
        let size = window.frame.size
        let scale = min(CGFloat(filter.pointPixelScale), 1280 / size.width, 800 / size.height)
        config.width = Int(size.width * scale / 2) * 2
        config.height = Int(size.height * scale / 2) * 2
        config.minimumFrameInterval = CMTime(value: 1, timescale: 30)
        config.pixelFormat = kCVPixelFormatType_32BGRA
        config.showsCursor = false
        config.ignoreShadowsSingleWindow = true
        config.capturesAudio = false
        let frames = Frames()
        let stream = SCStream(filter: filter, configuration: config, delegate: nil)
        try stream.addStreamOutput(frames, type: .screen, sampleHandlerQueue: frames.queue)
        let writer = try AVAssetWriter(outputURL: URL(fileURLWithPath: args[2]), fileType: .mp4)
        writer.shouldOptimizeForNetworkUse = true
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: config.width, AVVideoHeightKey: config.height,
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 1450000,
                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 48]
        ])
        input.expectsMediaDataInRealTime = true
        let pixels = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
        writer.add(input)
        guard writer.startWriting() else { fatalError("Encoder unavailable") }
        writer.startSession(atSourceTime: .zero)
        try await stream.startCapture()
        for _ in 0..<200 {
            if frames.queue.sync(execute: { frames.latest != nil }) { break }
            try await Task.sleep(nanoseconds: 25_000_000)
        }
        guard frames.queue.sync(execute: { frames.latest != nil }) else { fatalError("No window frames") }
        let clock = ContinuousClock()
        let start = clock.now
        try Data().write(to: URL(fileURLWithPath: args[3]))
        var written = 0
        for i in 0..<168 {
            try await clock.sleep(until: start.advanced(by: .seconds(Double(i) / 24)))
            guard input.isReadyForMoreMediaData, let image = frames.queue.sync(execute: { frames.latest }) else { continue }
            guard pixels.append(image, withPresentationTime: CMTime(value: Int64(i), timescale: 24)) else { fatalError("Frame rejected") }
            written += 1
        }
        try await stream.stopCapture()
        writer.endSession(atSourceTime: CMTime(value: 7, timescale: 1))
        input.markAsFinished()
        await writer.finishWriting()
        guard written >= 150, writer.status == .completed else { fatalError("Incomplete video") }
    }
}
