import Foundation

/// Map whole phrases in one pass over the original. Inserted text is never another match.
enum TranscriptCorrections {
    struct Result {
        let text: String
        let count: Int
        let first: NSRange?
    }
    enum Problem: LocalizedError {
        case rule(Int), duplicate(Int), limit, tooManyMatches
        var errorDescription: String? {
            switch self {
            case .rule(let n): return "On line \(n), enter a phrase, = and its correction."
            case .duplicate(let n): return "The phrase on line \(n) already has a correction."
            case .tooManyMatches: return "More than 20,000 corrections. Split the transcript into smaller sections."
            case .limit: return "Use up to 100 rules, 120 characters per phrase and 1 MB of transcript."
            }
        }
    }
    static func correct(_ input: String, rules: String) throws -> Result {
        guard input.utf8.count <= 1_000_000, rules.utf8.count <= 50_000 else { throw Problem.limit }
        var changes = [String: String]()
        for (index, raw) in rules.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n").enumerated() {
            let line = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            if line.isEmpty { continue }
            let pair = line.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            guard pair.count == 2, !pair[0].isEmpty, !pair[1].isEmpty, pair[0] != pair[1] else {
                throw Problem.rule(index + 1)
            }
            guard changes[pair[0]] == nil else { throw Problem.duplicate(index + 1) }
            guard changes.count < 100, pair.allSatisfy({ $0.utf16.count <= 120 }) else { throw Problem.limit }
            changes[pair[0]] = pair[1]
        }
        guard !changes.isEmpty else { throw Problem.rule(1) }
        let phrases = changes.keys.sorted { $0.utf16.count > $1.utf16.count }
            .map { NSRegularExpression.escapedPattern(for: $0) }.joined(separator: "|")
        let word = #"[\p{L}\p{M}\p{N}_]"#
        let rx = try NSRegularExpression(pattern: "(?<!\(word))(?:\(phrases))(?!\(word))")
        let original = input as NSString
        var cursor = 0, count = 0, result = ""
        var first: NSRange?
        var exceeded = false
        rx.enumerateMatches(in: input, range: NSRange(location: 0, length: original.length)) { match, _, stop in
            guard let r = match?.range, let corrected = changes[original.substring(with: r)] else { return }
            if count >= 20_000 { exceeded = true; stop.pointee = true; return }
            result += original.substring(with: NSRange(location: cursor, length: r.location - cursor))
            result += corrected
            cursor = NSMaxRange(r)
            if first == nil { first = r }
            count += 1
        }
        guard !exceeded else { throw Problem.tooManyMatches }
        result += original.substring(from: cursor)
        return Result(text: result, count: count, first: first)
    }
}
