import Foundation

enum CaptionCheck {
    struct Result {
        let vtt: String
        let count: Int
        let issues: [String]
    }
    enum Problem: LocalizedError {
        case format(Int), limit
        var errorDescription: String? {
            switch self {
            case .format(let n): return "Check the timing and text in cue \(n). Use a plain SRT export with start and end times."
            case .limit: return "Choose a nonempty SRT file under 1 MB with up to 10,000 cues."
            }
        }
    }
    private static func milliseconds(_ time: String) -> Int? {
        let fields = time.split(whereSeparator: { $0 == ":" || $0 == "," }).compactMap { Int($0) }
        guard fields.count == 4, fields[1] < 60, fields[2] < 60 else { return nil }
        return ((fields[0] * 60 + fields[1]) * 60 + fields[2]) * 1000 + fields[3]
    }
    private static func wrap(_ text: String) -> String {
        // Keep speaker turns on separate lines. Do not slice long words or change cue timing.
        text.components(separatedBy: "\n").map { line in
            guard line.count > 42 else { return line }
            var lines = [String](), current = ""
            for word in line.split(whereSeparator: { $0.isWhitespace }) {
                if !current.isEmpty && current.count + 1 + word.count > 42 {
                    lines.append(current)
                    current = ""
                }
                if !current.isEmpty { current += " " }
                current += word
            }
            lines.append(current)
            return lines.joined(separator: "\n")
        }.joined(separator: "\n")
    }
    static func convert(_ srt: String) throws -> Result {
        guard srt.utf8.count <= 1_000_000 else { throw Problem.limit }
        let normalized = srt.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        let lines = normalized.dropFirst(normalized.first == "\u{feff}" ? 1 : 0).components(separatedBy: "\n")
        let blocks = lines.split(whereSeparator: { $0.trimmingCharacters(in: .whitespaces).isEmpty })
        guard !blocks.isEmpty, blocks.count <= 10_000 else { throw Problem.limit }
        let timing = #"[0-9]{2,3}:[0-9]{2}:[0-9]{2},[0-9]{3}"#
        let pattern = try NSRegularExpression(pattern: "^(\(timing))\\s+-->\\s+(\(timing))$")
        var output = "WEBVTT\n\n", issues = [String](), lastStart = -1, lastEnd = 0
        for (index, block) in blocks.enumerated() {
            var cue = block[...]
            let n = index + 1
            if let number = cue.first, Int(number.trimmingCharacters(in: .whitespaces)) != nil { cue = cue.dropFirst() }
            guard cue.count >= 2 else { throw Problem.format(n) }
            let line = cue[cue.startIndex].trimmingCharacters(in: .whitespaces) as NSString
            guard let match = pattern.firstMatch(in: line as String, range: NSRange(location: 0, length: line.length)) else {
                throw Problem.format(n)
            }
            let from = line.substring(with: match.range(at: 1)), to = line.substring(with: match.range(at: 2))
            guard let start = milliseconds(from), let end = milliseconds(to), end > start, start >= lastStart else {
                throw Problem.format(n)
            }
            let body = cue.dropFirst().joined(separator: "\n")
            guard !body.contains("\0"), !cue.dropFirst().contains(where: { row in
                let line = row.trimmingCharacters(in: .whitespaces)
                return pattern.firstMatch(in: line, range: NSRange(location: 0, length: line.utf16.count)) != nil
            }) else { throw Problem.format(n) }
            let wrapped = wrap(body)
            var flags = [String]()
            if start < lastEnd { flags.append("overlap") }
            if body.count * 1000 > 20 * (end - start) { flags.append("over 20 characters per second") }
            let rows = wrapped.split(separator: "\n")
            if rows.count > 2 || rows.contains(where: { $0.count > 42 }) { flags.append("long caption") }
            if !flags.isEmpty { issues.append("Cue \(n) · \(from) · " + flags.joined(separator: ", ")) }
            let safe = wrapped.replacingOccurrences(of: "&", with: "&amp;")
                .replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;")
            output += "\(n)\n" + (from + " --> " + to).replacingOccurrences(of: ",", with: ".") + "\n" + safe + "\n\n"
            lastStart = start
            lastEnd = max(lastEnd, end)
        }
        return Result(vtt: output, count: blocks.count, issues: issues)
    }
}
