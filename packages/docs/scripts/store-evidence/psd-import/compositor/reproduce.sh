#!/usr/bin/env bash
# Standalone reproduce script: Compositor (robbietilton/Compositor) real PSD inner-decoder benchmark.
# Downloads the verbatim upstream decoder sources at a pinned commit via raw.githubusercontent.com
# into a temp build dir, adds leaf data-type shims (Shims.swift, embedded below - holders only, no
# pixel decoding), compiles with swiftc, and times PSDReader.read(Data) only (5 trials, median).
# No app UI is launched or tested. Requires: macOS, swiftc (Xcode CLT), curl, python3.
# Usage: ./reproduce.sh [input_dir] [output_json]   defaults: ../input (or ./input), ./results.json
set -euo pipefail
COMMIT=6fe28ab920c6e558461f92f90643f779501d1478
REPO=https://github.com/robbietilton/Compositor
RAW=https://raw.githubusercontent.com/robbietilton/Compositor/$COMMIT
INPUT="${1:-}"
OUT="${2:-./results.json}"
if [ -z "$INPUT" ]; then
  if [ -d ../input ]; then INPUT=../input; elif [ -d ./input ]; then INPUT=./input; else echo "input dir not found (pass as arg 1)" >&2; exit 2; fi
fi
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/src"
for f in Compositor/IO/PSD/PSDReader.swift Compositor/IO/PSD/PSDChannelCoder.swift Compositor/IO/PSD/PSDTypes.swift Compositor/IO/PSD/PSDEffects.swift Compositor/IO/PSD/PSDVector.swift Compositor/IO/PSD/PSDText.swift Compositor/IO/CMYK.swift Compositor/Document/DocumentLimits.swift Compositor/IO/ParallelWork.swift; do
  echo "fetch $f"
  curl -sf "$RAW/$f" -o "$WORK/src/$(basename "$f")"
done
cat > "$WORK/src/Shims.swift" <<'SHIMS_EOF'
// Leaf data-type shims for standalone compile of the real PSD decoder files.
// Decoder logic (PSDReader, PSDChannelCoder, PSDTypes, PSDEffects, PSDText,
// PSDVector, CMYK, DocumentLimits) is verbatim upstream. These types only
// hold values the decoder constructs; they do not decode pixels.
import AppKit
import CoreGraphics
import Foundation

nonisolated enum ProjectError: LocalizedError { case tooLarge
    var errorDescription: String? { "Too large." } }

nonisolated enum ExportError: LocalizedError { case render
    var errorDescription: String? { "Render failed." } }

nonisolated enum ImageImportError: LocalizedError {
    case unreadable, tooLarge
    var errorDescription: String? {
        switch self {
        case .unreadable: "The file could not be read."
        case .tooLarge: "The file exceeds size limits."
        }
    }
}

nonisolated enum LayerBlendMode: String, Sendable {
    case normal = "Normal", darken = "Darken", multiply = "Multiply", colorBurn = "Color Burn"
    case linearBurn = "Linear Burn", lighten = "Lighten", screen = "Screen", colorDodge = "Color Dodge"
    case linearDodge = "Linear Dodge (Add)", overlay = "Overlay", softLight = "Soft Light", hardLight = "Hard Light"
    case vividLight = "Vivid Light", linearLight = "Linear Light", pinLight = "Pin Light", hardMix = "Hard Mix"
    case difference = "Difference", exclusion = "Exclusion", subtract = "Subtract", divide = "Divide"
    case hue = "Hue", saturation = "Saturation", color = "Color", luminosity = "Luminosity"
}

nonisolated struct PaletteColor: Equatable, Sendable {
    var red: CGFloat; var green: CGFloat; var blue: CGFloat
}

nonisolated enum AdjustmentKind: String, Sendable { case hsv, levels, curves }

nonisolated struct LevelRange: Equatable, Sendable {
    var black: Double = 0; var gamma: Double = 1; var white: Double = 255
    var outputBlack: Double = 0; var outputWhite: Double = 255
    var normalized: Self {
        func clamp(_ n: Double, _ r: ClosedRange<Double>, _ f: Double) -> Double { n.isFinite ? min(r.upperBound, max(r.lowerBound, n)) : f }
        var s = self
        s.black = clamp(black, 0...254, 0); s.white = clamp(white, (s.black + 1)...255, 255)
        s.gamma = clamp(gamma, 0.1...9.99, 1); s.outputBlack = clamp(outputBlack, 0...255, 0); s.outputWhite = clamp(outputWhite, 0...255, 255)
        return s
    }
}
nonisolated struct LevelsSettings: Equatable, Sendable { var ranges = Array(repeating: LevelRange(), count: 4) }
nonisolated struct CurvePoint: Equatable, Sendable { var x: Double; var y: Double }
nonisolated struct CurvesSettings: Equatable, Sendable {
    var channels = Array(repeating: [CurvePoint(x: 0, y: 0), CurvePoint(x: 255, y: 255)], count: 4)
    var isValid: Bool { channels.count == 4 && channels.allSatisfy { (2...32).contains($0.count) && $0.first?.x == 0 && $0.last?.x == 255 && zip($0, $0.dropFirst()).allSatisfy { $0.x < $1.x } } }
}
nonisolated enum ColorRange: String, CaseIterable, Sendable, Hashable { case master, reds, yellows, greens, cyans, blues, magentas
    static let colorRanges = ColorRange.allCases.filter { $0 != .master } }
nonisolated struct HueBand: Equatable, Sendable { var falloffStart: Double; var rangeStart: Double; var rangeEnd: Double; var falloffEnd: Double }
nonisolated struct RangeAdjustment: Equatable, Sendable { var hue: Double = 0; var saturation: Double = 0; var lightness: Double = 0 }
nonisolated struct HueSaturationSettings: Equatable, Sendable {
    var colorize = false
    var adjustments: [ColorRange: RangeAdjustment] = [:]
    var bands: [ColorRange: HueBand] = [:]
}
nonisolated struct LayerAdjustment: Equatable, Sendable {
    var kind: AdjustmentKind
    var levels = LevelsSettings(); var curves = CurvesSettings(); var hsvSettings: HueSaturationSettings?
}

nonisolated struct StrokeEffect: Equatable, Sendable { static let maxSize: CGFloat = 500; var enabled: Bool?; var size: CGFloat = 4; var red: CGFloat = 0; var green: CGFloat = 0; var blue: CGFloat = 0; var opacity: Double = 1; var inside = false }
nonisolated struct ShadowEffect: Equatable, Sendable { var enabled: Bool?; var angle: CGFloat = 90; var distance: CGFloat = 20; var blur: CGFloat = 20; var red: CGFloat = 0; var green: CGFloat = 0; var blue: CGFloat = 0; var opacity: Double = 0.5 }
nonisolated struct InnerShadowEffect: Equatable, Sendable { var enabled: Bool?; var angle: CGFloat = 90; var distance: CGFloat = 10; var blur: CGFloat = 10; var red: CGFloat = 0; var green: CGFloat = 0; var blue: CGFloat = 0; var opacity: Double = 0.5 }
nonisolated struct OuterGlowEffect: Equatable, Sendable { var enabled: Bool?; var size: CGFloat = 20; var red: CGFloat = 1; var green: CGFloat = 1; var blue: CGFloat = 1; var opacity: Double = 0.75 }
nonisolated struct InnerGlowEffect: Equatable, Sendable { var enabled: Bool?; var size: CGFloat = 10; var red: CGFloat = 1; var green: CGFloat = 1; var blue: CGFloat = 1; var opacity: Double = 0.75 }
nonisolated struct ColorOverlayEffect: Equatable, Sendable { var enabled: Bool?; var red: CGFloat = 0; var green: CGFloat = 0; var blue: CGFloat = 0; var opacity: Double = 1 }
nonisolated struct FillEffect: Equatable, Sendable { var opacity: Double = 0 }
nonisolated struct LayerEffects: Equatable, Sendable {
    var stroke: StrokeEffect?; var shadow: ShadowEffect?; var colorOverlay: ColorOverlayEffect?
    var innerShadow: InnerShadowEffect?; var outerGlow: OuterGlowEffect?; var innerGlow: InnerGlowEffect?; var fill: FillEffect?
    var isEmpty: Bool { stroke == nil && shadow == nil && colorOverlay == nil && innerShadow == nil && outerGlow == nil && innerGlow == nil && fill == nil }
}

nonisolated enum ShapeKind: Sendable {
    case rectangle, ellipse, line
    func path(in rect: CGRect, cornerRadius: CGFloat = 0) -> CGPath {
        if self == .ellipse { return CGPath(ellipseIn: rect, transform: nil) }
        let r = min(max(0, cornerRadius), rect.width / 2, rect.height / 2)
        return r > 0 ? CGPath(roundedRect: rect, cornerWidth: r, cornerHeight: r, transform: nil) : CGPath(rect: rect, transform: nil)
    }
}
nonisolated struct LayerShapeStyle: Equatable, Sendable {
    var kind: ShapeKind; var red: CGFloat; var green: CGFloat; var blue: CGFloat; var cornerRadius: CGFloat
    var color: PaletteColor { PaletteColor(red: red, green: green, blue: blue) }
}

nonisolated enum TextAlignment: Sendable { case left, center, right }
nonisolated struct LayerTextStyle: Equatable, Sendable {
    var content = "Text"; var fontName = "Helvetica"; var fontSize: CGFloat = 72
    var red: CGFloat = 0; var green: CGFloat = 0; var blue: CGFloat = 0
    var alignment: TextAlignment = .left; var tracking: CGFloat = 0; var leading: CGFloat = 0
    static let padding: CGFloat = 12
    var boxSize: CGSize? = nil
    var boxIsValid: Bool { guard let b = boxSize else { return true }; return b.width.isFinite && b.height.isFinite && (16...DocumentLimits.maxSideExtent).contains(b.width) && (16...DocumentLimits.maxSideExtent).contains(b.height) && b.width * b.height <= DocumentLimits.maxSurfaceExtent }
    var isValid: Bool { content.utf16.count <= 100_000 && boxIsValid && fontSize.isFinite && (1...2000).contains(fontSize) && [red, green, blue].allSatisfy { $0.isFinite && (0...1).contains($0) } && tracking.isFinite && (-100...1000).contains(tracking) && leading.isFinite && (0...5000).contains(leading) }
}
enum LayerSampling: Sendable { case high }
nonisolated struct LayerTransform: Equatable, Sendable {
    var origin: CGPoint; var size: CGSize; var rotation: CGFloat = 0; var flipX = false; var flipY = false; var sampling: LayerSampling = .high
    var isValid: Bool { [origin.x, origin.y, size.width, size.height, rotation].allSatisfy(\.isFinite) && (1...300_000).contains(size.width) && (1...300_000).contains(size.height) }
}

// Minimal render helpers used only by PSDVector.live / raster paths.
nonisolated enum BrushRaster {
    static func context(width: Int, height: Int, mask: Bool) throws -> CGContext {
        guard let c = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * (mask ? 1 : 4),
            space: mask ? CGColorSpaceCreateDeviceGray() : CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: mask ? CGImageAlphaInfo.none.rawValue : (CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)) else { throw ImageImportError.unreadable }
        c.translateBy(x: 0, y: CGFloat(height)); c.scaleBy(x: 1, y: -1); return c
    }
}
nonisolated enum EditorSession {
    static let maxShapePixels = DocumentLimits.maxSurfacePixels
    // Text-render stubs: PSDReader.parse never calls render(); Builder would.
    static func textAttributes(_ style: LayerTextStyle) -> [NSAttributedString.Key: Any] {
        [.font: NSFont(name: style.fontName, size: CGFloat(style.fontSize)) ?? NSFont.systemFont(ofSize: CGFloat(style.fontSize))]
    }
    @MainActor static func textImage(_ style: LayerTextStyle) throws -> CGImage {
        let w = max(1, Int(style.fontSize) * max(1, style.content.count)), h = max(1, Int(style.fontSize * 2))
        return try BrushRaster.context(width: w, height: h, mask: false).makeImage() ?? { throw ProjectError.tooLarge }()
    }
    static func shapeImage(_ kind: ShapeKind, size: CGSize, color: PaletteColor, cornerRadius: CGFloat = 0) throws -> CGImage {
        let w = max(1, Int(size.width)), h = max(1, Int(size.height))
        let ctx = try BrushRaster.context(width: w, height: h, mask: false)
        ctx.setFillColor(CGColor(red: color.red, green: color.green, blue: color.blue, alpha: 1))
        ctx.addPath(kind.path(in: CGRect(x: 0, y: 0, width: size.width, height: size.height), cornerRadius: cornerRadius))
        ctx.drawPath(using: .fill)
        guard let img = ctx.makeImage() else { throw ImageImportError.unreadable }
        return img
    }
}
SHIMS_EOF
cat > "$WORK/src/main.swift" <<'MAIN_EOF'
import Foundation

// Inner-decoder benchmark: times PSDReader.read(Data) only. File loading is outside timing.
let args = CommandLine.arguments
guard args.count >= 3 else { fputs("usage: harness <input_dir> <output_json>\n", stderr); exit(2) }
let inputDir = args[1], outPath = args[2]
let trials = args.count > 3 ? (Int(args[3]) ?? 5) : 5
let fm = FileManager.default
let files = ((try? fm.contentsOfDirectory(atPath: inputDir)) ?? [])
    .filter { $0.lowercased().hasSuffix(".psd") }.sorted()

func kindName(_ k: PSDLayerKind) -> String {
    switch k { case .raster: "raster"; case .group: "group"; case .adjustment: "adjustment"; case .text: "text"; case .smartObject: "smartObject"; case .effects: "effects"; case .vector: "vector"; case .other: "other" }
}
var results: [[String: Any]] = []
for name in files {
    let url = URL(fileURLWithPath: inputDir).appendingPathComponent(name)
    let data = try! Data(contentsOf: url)
    _ = try? PSDReader.read(data) // untimed warmup
    var timesMs: [Double] = []
    var lastDoc: PSDDocument? = nil
    var lastError: String? = nil
    var okCount = 0
    for _ in 0..<trials {
        let t0 = DispatchTime.now().uptimeNanoseconds
        do {
            let doc = try PSDReader.read(data)
            let t1 = DispatchTime.now().uptimeNanoseconds
            timesMs.append(Double(t1 - t0) / 1e6); lastDoc = doc; lastError = nil; okCount += 1
        } catch {
            let t1 = DispatchTime.now().uptimeNanoseconds
            timesMs.append(Double(t1 - t0) / 1e6); lastError = "\(type(of: error)): \(error.localizedDescription)"
        }
    }
    let sorted = timesMs.sorted()
    let median = sorted.isEmpty ? 0 : (sorted.count % 2 == 1 ? sorted[sorted.count / 2] : (sorted[sorted.count/2-1] + sorted[sorted.count/2]) / 2)
    var entry: [String: Any] = [
        "file": name, "bytes": data.count,
        "trials_ms": timesMs.map { ($0 * 1000).rounded() / 1000 },
        "median_ms": (median * 1000).rounded() / 1000,
        "outcome": okCount == trials ? "ok" : (okCount > 0 ? "partial" : "failed"),
    ]
    if let e = lastError { entry["error"] = e }
    if let doc = lastDoc {
        entry["width"] = doc.width; entry["height"] = doc.height; entry["resolution"] = doc.resolution
        entry["layer_count"] = doc.layers.count
        entry["layers_with_image"] = doc.layers.filter { $0.image != nil }.count
        entry["layers_with_mask"] = doc.layers.filter { $0.mask != nil }.count
        entry["groups"] = doc.layers.filter { $0.isGroup }.count
        entry["hidden_layers"] = doc.layers.filter { !$0.isVisible }.count
        var kinds: [String: Int] = [:]
        for l in doc.layers { kinds[kindName(l.kind), default: 0] += 1 }
        entry["kinds"] = kinds
        entry["layer_names"] = doc.layers.map { $0.name }
        entry["total_layer_pixels"] = doc.layers.reduce(0) { $0 + (($1.image?.width ?? 0) * ($1.image?.height ?? 0)) }
    } else {
        entry["layer_count"] = 0; entry["layers_with_image"] = 0; entry["layers_with_mask"] = 0; entry["groups"] = 0; entry["hidden_layers"] = 0
        entry["kinds"] = [String: Int](); entry["layer_names"] = [String](); entry["total_layer_pixels"] = 0
    }
    results.append(entry)
    print("\(name): \(entry["outcome"]!) median=\(entry["median_ms"]!)ms layers=\(entry["layer_count"]!)")
}
let payload: [String: Any] = [
    "decoder": "robbietilton/Compositor PSDReader.read(Data) -> PSDDocument (inner decoder only; no app UI, no PSDDocumentBuilder/ImageLayer conversion)",
    "trials_per_file": trials, "files": results.count,
    "ok": results.filter { ($0["outcome"] as? String) == "ok" }.count,
    "failed": results.filter { ($0["outcome"] as? String) == "failed" }.count,
    "partial": results.filter { ($0["outcome"] as? String) == "partial" }.count,
    "results": results,
    "limits": ["maxSide": DocumentLimits.maxSide, "maxSurfacePixels": DocumentLimits.maxSurfacePixels,
               "documentPixelBudget": DocumentLimits.documentPixelBudget, "maxLayersPerFile": 10000,
               "supportedDepth": [8, 16], "supportedColorModes": [3, 4]],
]
let out = try! JSONSerialization.data(withJSONObject: payload, options: [.prettyPrinted, .sortedKeys])
try! out.write(to: URL(fileURLWithPath: outPath))
print("wrote \(outPath)")
MAIN_EOF
echo "compiling (swiftc -O)..."
swiftc -O -o "$WORK/harness" "$WORK/src"/*.swift -framework AppKit -framework CoreGraphics -framework ColorSync -framework UniformTypeIdentifiers
echo "running 5 trials per file (inner decoder only)..."
"$WORK/harness" "$INPUT" "$WORK/raw.json" 5
# Merge sources.json metadata (if found) and stamp provenance.
python3 - "$WORK/raw.json" "$OUT" "$INPUT" "$COMMIT" <<'PYEOF'
import json, sys, pathlib, hashlib
raw_p, out_p, inp, commit = sys.argv[1:5]
d = json.load(open(raw_p))
d["upstream"] = {"repo": "https://github.com/robbietilton/Compositor", "commit": commit,
  "decoder_entry": "PSDReader.read(_ data: Data, remainingPixels:) -> PSDDocument",
  "scope": "inner decoder only (PSDReader + PSDChannelCoder + PSDTypes + PSDEffects + PSDText.parse + PSDVector + CMYK); no PSDDocumentBuilder, no ImageLayer conversion, no app UI"}
d["method"] = "1 untimed warmup + 5 timed trials per file; Data preloaded outside timing; median_ms reported. Swift -O, macOS."
# find sources.json
cands = [pathlib.Path(inp).parent/"sources.json", pathlib.Path("sources.json"), pathlib.Path(inp)/"sources.json"]
src = {}
for c in cands:
    if c.exists():
        src = {s["id"]: s for s in json.load(open(c))}; d["sources_json"] = str(c); break
for r in d["results"]:
    s = src.get(r["file"][:-4])
    if s:
        r["source"] = s; r["sha256_verified"] = (hashlib.sha256(pathlib.Path(inp, r["file"]).read_bytes()).hexdigest() == s["sha256"])
        r["expected_width"], r["expected_height"], r["expected_depth"], r["expected_mode"] = s["width"], s["height"], s["depth"], s["mode"]
pathlib.Path(out_p).parent.mkdir(parents=True, exist_ok=True)
json.dump(d, open(out_p, "w"), indent=2, sort_keys=True)
print(f"wrote {out_p}: {d['ok']}/{d['files']} ok, {d['failed']} failed")
PYEOF
