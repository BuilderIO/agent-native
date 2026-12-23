import AppKit
import Carbon
import Foundation

let cliArgs = CommandLine.arguments
let isStandaloneMode = cliArgs.contains("--standalone")

let transientPasteboardType = NSPasteboard.PasteboardType("org.nspasteboard.TransientType")

func emitJson(_ payload: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: payload, options: []) else { return }
    var out = data
    out.append(0x0A)
    FileHandle.standardOutput.write(out)
}

func axAttribute(_ node: AXUIElement, _ key: String) -> CFTypeRef? {
    var value: CFTypeRef?
    let status = AXUIElementCopyAttributeValue(node, key as CFString, &value)
    return status == .success ? value : nil
}

func axElement(_ node: AXUIElement, _ key: String) -> AXUIElement? {
    guard let value = axAttribute(node, key), CFGetTypeID(value) == AXUIElementGetTypeID() else {
        return nil
    }
    return (value as! AXUIElement)
}

func focusedWindowInfo(for application: AXUIElement) -> (bounds: [String: Double]?, title: String) {
    guard let window = axElement(application, kAXFocusedWindowAttribute) ??
            axElement(application, kAXMainWindowAttribute) else {
        return (nil, "")
    }
    let title = (axAttribute(window, kAXTitleAttribute) as? String) ?? ""
    var posPoint = CGPoint.zero
    var sizeVal = CGSize.zero
    var hasPos = false
    var hasSize = false
    if let rawPos = axAttribute(window, kAXPositionAttribute),
       CFGetTypeID(rawPos) == AXValueGetTypeID() {
        hasPos = AXValueGetValue(rawPos as! AXValue, .cgPoint, &posPoint)
    }
    if let rawSize = axAttribute(window, kAXSizeAttribute),
       CFGetTypeID(rawSize) == AXValueGetTypeID() {
        hasSize = AXValueGetValue(rawSize as! AXValue, .cgSize, &sizeVal)
    }
    guard hasPos, hasSize, sizeVal.width > 0, sizeVal.height > 0 else {
        return (nil, title)
    }
    return ([
        "x": Double(posPoint.x),
        "y": Double(posPoint.y),
        "width": Double(sizeVal.width),
        "height": Double(sizeVal.height),
    ], title)
}

struct PasteboardSnapshot {
    let items: [[NSPasteboard.PasteboardType: Data]]
}

func snapshotPasteboard(_ pb: NSPasteboard) -> PasteboardSnapshot {
    let items = (pb.pasteboardItems ?? []).map { item -> [NSPasteboard.PasteboardType: Data] in
        var dict: [NSPasteboard.PasteboardType: Data] = [:]
        for type in item.types {
            if let data = item.data(forType: type) {
                dict[type] = data
            }
        }
        return dict
    }
    return PasteboardSnapshot(items: items)
}

func restorePasteboard(_ pb: NSPasteboard, _ snapshot: PasteboardSnapshot) {
    pb.clearContents()
    guard !snapshot.items.isEmpty else { return }
    let restored: [NSPasteboardItem] = snapshot.items.map { dict in
        let item = NSPasteboardItem()
        for (type, data) in dict {
            item.setData(data, forType: type)
        }
        return item
    }
    pb.writeObjects(restored)
}

func postCommandKey(keyCode: CGKeyCode, to targetPid: pid_t) {
    guard let source = CGEventSource(stateID: .combinedSessionState),
          let down = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: true),
          let up = CGEvent(keyboardEventSource: source, virtualKey: keyCode, keyDown: false) else {
        return
    }
    down.flags = .maskCommand
    up.flags = .maskCommand
    down.postToPid(targetPid)
    up.postToPid(targetPid)
}

func captureGhosttySelectedText(pid: pid_t, application: AXUIElement) -> String? {
    if let focused = axElement(application, kAXFocusedUIElementAttribute),
       let text = axAttribute(focused, kAXSelectedTextAttribute) as? String {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            return String(trimmed.prefix(4000))
        }
    }

    let pb = NSPasteboard.general
    let saved = snapshotPasteboard(pb)
    let beforeCount = pb.changeCount
    postCommandKey(keyCode: CGKeyCode(kVK_ANSI_C), to: pid)

    var captured: String? = nil
    for _ in 0..<10 {
        usleep(10_000)
        if pb.changeCount != beforeCount {
            if let str = pb.string(forType: .string) {
                let trimmed = str.trimmingCharacters(in: .whitespacesAndNewlines)
                if !trimmed.isEmpty {
                    captured = String(trimmed.prefix(4000))
                }
            }
            break
        }
    }
    restorePasteboard(pb, saved)
    return captured
}

func sanitizeInsertCommand(_ command: String) -> String {
    command
        .replacingOccurrences(of: "\r\n", with: " ")
        .replacingOccurrences(of: "\n", with: " ")
        .replacingOccurrences(of: "\r", with: " ")
        .trimmingCharacters(in: .whitespacesAndNewlines)
}

func pasteCommandIntoGhostty(
    command: String,
    target: NSRunningApplication,
    pid: pid_t,
    application: AXUIElement,
    completion: ((Bool) -> Void)? = nil
) {
    let sanitized = sanitizeInsertCommand(command)
    guard !sanitized.isEmpty, !target.isTerminated, AXIsProcessTrusted() else {
        completion?(false)
        return
    }

    target.activate(options: [])
    if let window = axElement(application, kAXFocusedWindowAttribute) ??
            axElement(application, kAXMainWindowAttribute) {
        AXUIElementPerformAction(window, kAXRaiseAction as CFString)
    }

    DispatchQueue.main.asyncAfter(deadline: .now() + 0.06) {
        let pb = NSPasteboard.general
        let saved = snapshotPasteboard(pb)
        pb.clearContents()
        let item = NSPasteboardItem()
        item.setString(sanitized, forType: .string)
        item.setData(Data(), forType: transientPasteboardType)
        pb.writeObjects([item])

        postCommandKey(keyCode: CGKeyCode(kVK_ANSI_V), to: pid)
        completion?(true)

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.16) {
            restorePasteboard(pb, saved)
        }
    }
}

func focusGhostty(target: NSRunningApplication, application: AXUIElement) {
    guard !target.isTerminated else { return }
    target.activate(options: [])
    if let window = axElement(application, kAXFocusedWindowAttribute) ??
            axElement(application, kAXMainWindowAttribute) {
        AXUIElementPerformAction(window, kAXRaiseAction as CFString)
    }
}

// MARK: - Standalone Local CLI Overlay (zero Agent-Native Desktop required)

enum LocalCliBackend {
    case claude(String)
    case codex(String)
}

func findExecutable(_ name: String) -> String? {
    let fm = FileManager.default
    let env = ProcessInfo.processInfo.environment
    if let override = env[name == "claude" ? "CLAUDE_BIN" : "CODEX_BIN"], !override.isEmpty,
       fm.isExecutableFile(atPath: override) {
        return override
    }
    let home = fm.homeDirectoryForCurrentUser.path
    var dirs = (env["PATH"] ?? "").split(separator: ":").map(String.init)
    dirs.append(contentsOf: [
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "\(home)/.local/bin",
        "\(home)/.npm-global/bin",
    ])
    for dir in dirs {
        let candidate = "\(dir)/\(name)"
        if fm.isExecutableFile(atPath: candidate) {
            return candidate
        }
    }
    return nil
}

func detectStandaloneCliBackend() -> LocalCliBackend? {
    let fm = FileManager.default
    let env = ProcessInfo.processInfo.environment
    let home = fm.homeDirectoryForCurrentUser.path

    if let claudeBin = findExecutable("claude") {
        let claudeDir = env["CLAUDE_CONFIG_DIR"] ?? "\(home)/.claude"
        let hasKey = !(env["ANTHROPIC_API_KEY"] ?? "").isEmpty
        let hasCredFile = fm.fileExists(atPath: "\(claudeDir)/.credentials.json")
            || fm.fileExists(atPath: "\(claudeDir)/.claude.json")
            || fm.fileExists(atPath: "\(home)/.claude.json")
        if hasKey || hasCredFile {
            return .claude(claudeBin)
        }
        let sec = Process()
        sec.executableURL = URL(fileURLWithPath: "/usr/bin/security")
        sec.arguments = ["find-generic-password", "-s", "Claude Code-credentials"]
        sec.standardOutput = FileHandle.nullDevice
        sec.standardError = FileHandle.nullDevice
        if (try? sec.run()) != nil {
            sec.waitUntilExit()
            if sec.terminationStatus == 0 {
                return .claude(claudeBin)
            }
        }
    }

    if let codexBin = findExecutable("codex") {
        let codexHome = env["CODEX_HOME"] ?? "\(home)/.codex"
        let hasKey = !(env["OPENAI_API_KEY"] ?? "").isEmpty
        let hasAuth = fm.fileExists(atPath: "\(codexHome)/auth.json")
        if hasKey || hasAuth {
            return .codex(codexBin)
        }
    }

    return nil
}

func parseCommandOutput(_ raw: String) -> (command: String, explanation: String) {
    var command = ""
    var explanation = ""
    for rawLine in raw.replacingOccurrences(of: "\r\n", with: "\n").split(separator: "\n") {
        let line = rawLine.trimmingCharacters(in: .whitespaces)
        if line.uppercased().hasPrefix("COMMAND:") {
            command = String(line.dropFirst("COMMAND:".count)).trimmingCharacters(in: .whitespaces)
        } else if line.uppercased().hasPrefix("EXPLANATION:") {
            explanation = String(line.dropFirst("EXPLANATION:".count)).trimmingCharacters(in: .whitespaces)
        }
    }
    if command.isEmpty {
        let lines = raw.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty && !$0.hasPrefix("```") }
        command = lines.first ?? ""
        explanation = lines.dropFirst().joined(separator: " ")
    }
    return (sanitizeInsertCommand(command), explanation)
}

func runStandaloneCli(
    backend: LocalCliBackend,
    mode: String,
    prompt: String,
    selectedError: String?,
    completion: @escaping @Sendable (String, String, String?) -> Void
) -> Process? {
    let systemPrompt = [
        "You are an expert macOS terminal assistant inside Ghostty.",
        "Return ONLY two labeled lines with no markdown code fences:",
        "COMMAND: <exact single-line macOS shell command>",
        "EXPLANATION: <one concise sentence explaining the flags or fix>",
    ].joined(separator: "\n")

    var userLines: [String] = []
    if mode == "fix-this-error" {
        userLines.append("Task: Suggest the best macOS shell command to fix or diagnose this terminal error.")
        if !prompt.isEmpty { userLines.append("User note: \(prompt)") }
        if let err = selectedError, !err.isEmpty {
            userLines.append("Selected terminal error:\n\(err)")
        }
    } else {
        userLines.append("Task: Suggest the safest macOS shell command for this request.")
        userLines.append("Request: \(prompt)")
    }
    let userPrompt = userLines.joined(separator: "\n")

    let proc = Process()
    let stdinPipe = Pipe()
    let stdoutPipe = Pipe()
    proc.standardInput = stdinPipe
    proc.standardOutput = stdoutPipe
    proc.standardError = FileHandle.nullDevice

    let tmpDir = FileManager.default.temporaryDirectory.appendingPathComponent("an-ghostty-cli-\(UUID().uuidString)")
    try? FileManager.default.createDirectory(at: tmpDir, withIntermediateDirectories: true)
    proc.currentDirectoryURL = tmpDir

    let payload: String
    switch backend {
    case .claude(let bin):
        proc.executableURL = URL(fileURLWithPath: bin)
        proc.arguments = [
            "-p",
            "--safe-mode",
            "--tools", "",
            "--strict-mcp-config",
            "--mcp-config", "{\"mcpServers\":{}}",
            "--settings", "{\"disableAllHooks\":true}",
            "--disable-slash-commands",
            "--no-session-persistence",
            "--permission-mode", "dontAsk",
            "--system-prompt", systemPrompt,
        ]
        payload = userPrompt
    case .codex(let bin):
        proc.executableURL = URL(fileURLWithPath: bin)
        proc.arguments = [
            "exec",
            "--ephemeral",
            "--skip-git-repo-check",
            "-s", "read-only",
            "--config", "model_reasoning_effort=\"low\"",
            "-",
        ]
        payload = "\(systemPrompt)\n\n\(userPrompt)"
    }

    do {
        try proc.run()
    } catch {
        try? FileManager.default.removeItem(at: tmpDir)
        completion("", "", "Could not start local CLI.")
        return nil
    }

    stdinPipe.fileHandleForWriting.write(Data(payload.utf8))
    try? stdinPipe.fileHandleForWriting.close()

    DispatchQueue.global(qos: .userInitiated).async {
        let data = stdoutPipe.fileHandleForReading.readDataToEndOfFile()
        proc.waitUntilExit()
        try? FileManager.default.removeItem(at: tmpDir)
        let raw = String(data: data, encoding: .utf8) ?? ""
        let parsed = parseCommandOutput(raw)
        if !parsed.command.isEmpty {
            completion(parsed.command, parsed.explanation, nil)
        } else {
            completion("", "", "No shell command was suggested.")
        }
    }
    return proc
}

final class StandaloneHudPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

@MainActor
final class StandaloneHudController: NSObject, NSTextFieldDelegate, NSWindowDelegate {
    private let target: NSRunningApplication
    private let pid: pid_t
    private let application: AXUIElement
    private let panel: StandaloneHudPanel
    private let inputField = NSTextField()
    private let errorLabel = NSTextField(labelWithString: "")
    private let divider = NSBox()
    private let commandLabel = NSTextField(labelWithString: "")
    private let explanationLabel = NSTextField(labelWithString: "")
    private let escLabel = NSTextField(labelWithString: "Esc")
    private let insertButton = NSButton(title: "Insert ↵", target: nil, action: nil)

    private var currentMode = "natural-language-terminal"
    private var selectedError: String? = nil
    private var suggestedCommand = ""
    private var runningProcess: Process? = nil

    init(target: NSRunningApplication, pid: pid_t, application: AXUIElement) {
        self.target = target
        self.pid = pid
        self.application = application
        self.panel = StandaloneHudPanel(
            contentRect: NSRect(x: 0, y: 0, width: 540, height: 50),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        super.init()
        setupPanel()
    }

    private func setupPanel() {
        panel.level = .floating
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.delegate = self

        let visual = NSVisualEffectView(frame: panel.contentView!.bounds)
        visual.autoresizingMask = [.width, .height]
        visual.material = .hudWindow
        visual.state = .active
        visual.blendingMode = .behindWindow
        visual.wantsLayer = true
        visual.layer?.cornerRadius = 13
        visual.layer?.borderWidth = 1
        visual.layer?.borderColor = NSColor.white.withAlphaComponent(0.14).cgColor
        panel.contentView = visual

        errorLabel.font = NSFont.monospacedSystemFont(ofSize: 11.5, weight: .regular)
        errorLabel.textColor = NSColor.systemRed.withAlphaComponent(0.85)
        errorLabel.lineBreakMode = .byTruncatingTail
        errorLabel.isHidden = true

        inputField.isBordered = false
        inputField.drawsBackground = false
        inputField.focusRingType = .none
        inputField.font = NSFont.systemFont(ofSize: 14, weight: .regular)
        inputField.placeholderString = "Describe a command..."
        inputField.delegate = self

        divider.boxType = .separator
        divider.isHidden = true

        commandLabel.font = NSFont.monospacedSystemFont(ofSize: 13.5, weight: .medium)
        commandLabel.lineBreakMode = .byTruncatingTail
        commandLabel.isSelectable = true
        commandLabel.isHidden = true

        explanationLabel.font = NSFont.systemFont(ofSize: 12, weight: .regular)
        explanationLabel.textColor = .secondaryLabelColor
        explanationLabel.maximumNumberOfLines = 2
        explanationLabel.isHidden = true

        escLabel.font = NSFont.systemFont(ofSize: 11.5, weight: .regular)
        escLabel.textColor = .tertiaryLabelColor
        escLabel.isHidden = true

        insertButton.bezelStyle = .rounded
        insertButton.target = self
        insertButton.action = #selector(insertSuggestedCommand)
        insertButton.isHidden = true

        for view in [errorLabel, inputField, divider, commandLabel, explanationLabel, escLabel, insertButton] as [NSView] {
            visual.addSubview(view)
        }
        layoutSubviews()
    }

    private func layoutSubviews() {
        let width: CGFloat = 540
        var height: CGFloat = 48
        let hasError = !(selectedError?.isEmpty ?? true)
        let hasResult = !commandLabel.isHidden
        if hasError { height += 22 }
        if hasResult { height += 88 }

        var frame = panel.frame
        let top = frame.maxY
        frame.size = NSSize(width: width, height: height)
        frame.origin.y = top - height
        panel.setFrame(frame, display: true)

        var y = height - 14
        if hasError {
            errorLabel.isHidden = false
            errorLabel.frame = NSRect(x: 16, y: y - 16, width: width - 32, height: 16)
            y -= 24
        } else {
            errorLabel.isHidden = true
        }

        inputField.frame = NSRect(x: 16, y: y - 22, width: width - 32, height: 22)
        y -= 32

        if hasResult {
            divider.isHidden = false
            divider.frame = NSRect(x: 0, y: y, width: width, height: 1)
            y -= 28
            commandLabel.frame = NSRect(x: 16, y: y, width: width - 32, height: 20)
            y -= 24
            explanationLabel.frame = NSRect(x: 16, y: y, width: width - 32, height: 18)
            y -= 28
            escLabel.isHidden = false
            escLabel.frame = NSRect(x: 16, y: 12, width: 60, height: 18)
            insertButton.isHidden = false
            insertButton.frame = NSRect(x: width - 92, y: 8, width: 78, height: 26)
        } else {
            divider.isHidden = true
            explanationLabel.isHidden = true
            escLabel.isHidden = true
            insertButton.isHidden = true
        }
    }

    func open(mode: String, bounds: [String: Double]?, errorText: String?) {
        runningProcess?.terminate()
        runningProcess = nil
        currentMode = mode
        selectedError = errorText
        suggestedCommand = ""
        inputField.stringValue = ""
        inputField.placeholderString = mode == "fix-this-error"
            ? (errorText != nil ? "Add context or press Return to fix..." : "Describe the error to fix...")
            : "Describe a command..."
        errorLabel.stringValue = errorText?.split(separator: "\n").first.map(String.init) ?? ""
        commandLabel.isHidden = true
        explanationLabel.isHidden = true

        if detectStandaloneCliBackend() == nil {
            commandLabel.stringValue = "Run `claude login` or `codex login` to connect"
            explanationLabel.stringValue = "Uses your existing local CLI authentication."
            commandLabel.isHidden = false
            explanationLabel.isHidden = false
        }

        let screenFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        var x = screenFrame.midX - 270
        var topY = screenFrame.maxY - 120
        if let b = bounds, let bx = b["x"], let by = b["y"], let bw = b["width"] {
            x = CGFloat(bx + (bw - 540) / 2.0)
            topY = screenFrame.maxY - CGFloat(by) - 72
        }
        panel.setFrame(NSRect(x: x, y: topY - 48, width: 540, height: 48), display: false)
        layoutSubviews()
        panel.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        panel.makeFirstResponder(inputField)

        if mode == "fix-this-error", let err = errorText, !err.isEmpty {
            submitPrompt()
        }
    }

    func dismiss(refocus: Bool) {
        runningProcess?.terminate()
        runningProcess = nil
        panel.orderOut(nil)
        if refocus {
            focusGhostty(target: target, application: application)
        }
    }

    func windowDidResignKey(_ notification: Notification) {
        dismiss(refocus: false)
    }

    func control(_ control: NSControl, textView: NSTextView, doCommandBy commandSelector: Selector) -> Bool {
        if commandSelector == #selector(NSResponder.cancelOperation(_:)) {
            dismiss(refocus: true)
            return true
        }
        if commandSelector == #selector(NSResponder.insertNewline(_:)) {
            if !suggestedCommand.isEmpty && inputField.stringValue.trimmingCharacters(in: .whitespaces).isEmpty {
                insertSuggestedCommand()
            } else {
                submitPrompt()
            }
            return true
        }
        return false
    }

    private func submitPrompt() {
        guard let backend = detectStandaloneCliBackend() else { return }
        let prompt = inputField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !prompt.isEmpty || !(selectedError?.isEmpty ?? true) else { return }
        runningProcess?.terminate()
        suggestedCommand = ""
        commandLabel.stringValue = currentMode == "fix-this-error" ? "Finding fix..." : "Generating command..."
        explanationLabel.stringValue = ""
        commandLabel.isHidden = false
        explanationLabel.isHidden = false
        layoutSubviews()

        runningProcess = runStandaloneCli(
            backend: backend,
            mode: currentMode,
            prompt: prompt,
            selectedError: selectedError
        ) { [weak self] cmd, exp, err in
            DispatchQueue.main.async {
                guard let self else { return }
                if let err {
                    self.commandLabel.stringValue = err
                    self.explanationLabel.stringValue = ""
                } else {
                    self.suggestedCommand = cmd
                    self.commandLabel.stringValue = cmd
                    self.explanationLabel.stringValue = exp
                }
                self.layoutSubviews()
            }
        }
    }

    @objc private func insertSuggestedCommand() {
        guard !suggestedCommand.isEmpty else { return }
        let cmd = suggestedCommand
        dismiss(refocus: false)
        pasteCommandIntoGhostty(command: cmd, target: target, pid: pid, application: application)
    }
}

// MARK: - Entry Point

var standaloneTapRef: CFMachPort? = nil
var standaloneTargetRef: NSRunningApplication? = nil
var standalonePidRef: pid_t = 0
var standaloneAxAppRef: AXUIElement? = nil
@MainActor var standaloneControllerRef: StandaloneHudController? = nil

if isStandaloneMode {
    guard AXIsProcessTrusted() else {
        FileHandle.standardError.write(Data("Allow Accessibility permission for Ghostty HUD and try again.\n".utf8))
        exit(1)
    }
    guard let ghostty = NSRunningApplication.runningApplications(withBundleIdentifier: "com.mitchellh.ghostty").first else {
        FileHandle.standardError.write(Data("Ghostty is not running.\n".utf8))
        exit(2)
    }
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)

    standaloneTargetRef = ghostty
    standalonePidRef = ghostty.processIdentifier
    let axApp = AXUIElementCreateApplication(standalonePidRef)
    standaloneAxAppRef = axApp
    MainActor.assumeIsolated {
        standaloneControllerRef = StandaloneHudController(target: ghostty, pid: standalonePidRef, application: axApp)
    }

    let tap: CFMachPort? = CGEvent.tapCreateForPid(
        pid: standalonePidRef,
        place: .headInsertEventTap,
        options: .defaultTap,
        eventsOfInterest: 1 << CGEventType.keyDown.rawValue,
        callback: { _, type, event, _ in
            if type == .tapDisabledByTimeout {
                if let activeTap = standaloneTapRef { CGEvent.tapEnable(tap: activeTap, enable: true) }
                return Unmanaged.passUnretained(event)
            }
            guard type == .keyDown,
                  event.getIntegerValueField(.keyboardEventKeycode) == kVK_ANSI_I else {
                return Unmanaged.passUnretained(event)
            }
            let mask: CGEventFlags = [.maskControl, .maskCommand, .maskShift, .maskAlternate]
            let flags = event.flags.intersection(mask)
            let isRepeat = event.getIntegerValueField(.keyboardEventAutorepeat) != 0
            if flags == .maskCommand || flags == [.maskCommand, .maskShift] {
                if !isRepeat {
                    let mode = flags == [.maskCommand, .maskShift] ? "fix-this-error" : "natural-language-terminal"
                    DispatchQueue.main.async {
                        guard let targetApp = standaloneTargetRef,
                              let ax = standaloneAxAppRef,
                              !targetApp.isTerminated,
                              NSWorkspace.shared.frontmostApplication == targetApp else { return }
                        let info = focusedWindowInfo(for: ax)
                        let errText = mode == "fix-this-error"
                            ? captureGhosttySelectedText(pid: standalonePidRef, application: ax)
                            : nil
                        standaloneControllerRef?.open(mode: mode, bounds: info.bounds, errorText: errText)
                    }
                }
                return nil
            }
            return Unmanaged.passUnretained(event)
        },
        userInfo: nil
    )
    standaloneTapRef = tap
    guard let keyTap = tap else { exit(3) }
    CFRunLoopAddSource(CFRunLoopGetMain(), CFMachPortCreateRunLoopSource(nil, keyTap, 0), .commonModes)

    let exitSource = DispatchSource.makeProcessSource(identifier: standalonePidRef, eventMask: .exit, queue: .main)
    exitSource.setEventHandler { exit(0) }
    exitSource.resume()

    FileHandle.standardOutput.write(Data("ready\n".utf8))
    app.run()
    exit(0)
}

// MARK: - Electron IPC Host Mode

let parent = getppid()
guard parent > 1, cliArgs.count >= 3, let processID = pid_t(cliArgs[1]), processID > 1,
      let running = NSRunningApplication(processIdentifier: processID),
      running.bundleIdentifier == "com.mitchellh.ghostty",
      running.bundleURL?.standardizedFileURL.path == cliArgs[2],
      AXIsProcessTrusted() else { exit(1) }

let target = running
let pid = processID
let application = AXUIElementCreateApplication(pid)

// A chat attachment is a single AX read. Never synthesize Copy or read the pasteboard.
if cliArgs.count == 4, cliArgs[3] == "--selection" {
    var owner: pid_t = 0
    guard let focused = axElement(application, kAXFocusedUIElementAttribute),
          AXUIElementGetPid(focused, &owner) == .success, owner == pid,
          let selected = axAttribute(focused, kAXSelectedTextAttribute) as? String,
          let current = axElement(application, kAXFocusedUIElementAttribute),
          CFEqual(current, focused), !target.isTerminated, selected.utf16.count <= 16000 else { exit(1) }
    emitJson(["selection": selected])
    exit(0)
}

var activeModes: Set<String> = {
    if cliArgs.count >= 4 {
        return Set(cliArgs[3].split(separator: ",").map { String($0) }.filter { !$0.isEmpty })
    }
    return ["natural-language-terminal", "fix-this-error"]
}()

func handleTrigger(mode: String) {
    guard !target.isTerminated, NSWorkspace.shared.frontmostApplication == target else { return }
    let info = focusedWindowInfo(for: application)
    let selectedError: String? = (mode == "fix-this-error") ? captureGhosttySelectedText(pid: pid, application: application) : nil
    var payload: [String: Any] = [
        "type": "trigger",
        "mode": mode,
        "title": info.title,
    ]
    if let bounds = info.bounds {
        payload["bounds"] = bounds
    }
    if let selectedError = selectedError {
        payload["selectedError"] = selectedError
    }
    emitJson(payload)
}

let modifiers: CGEventFlags = [.maskControl, .maskCommand, .maskShift, .maskAlternate]
// Target the isolated Ghostty process only. Never install a session-wide keyboard hook.
// Preserves Cmd+K (clear screen), Cmd+Option+I (inspector), and Cmd+B (Toggle tabs).
let tap: CFMachPort? = CGEvent.tapCreateForPid(
    pid: pid,
    place: .headInsertEventTap,
    options: .defaultTap,
    eventsOfInterest: 1 << CGEventType.keyDown.rawValue,
    callback: { _, type, event, _ in
        if type == .tapDisabledByTimeout {
            if let tap = tap { CGEvent.tapEnable(tap: tap, enable: true) }
            return Unmanaged.passUnretained(event)
        }
        guard type == .keyDown,
              event.getIntegerValueField(.keyboardEventKeycode) == kVK_ANSI_I else {
            return Unmanaged.passUnretained(event)
        }
        let flags = event.flags.intersection(modifiers)
        let isRepeat = event.getIntegerValueField(.keyboardEventAutorepeat) != 0
        if flags == .maskCommand && activeModes.contains("natural-language-terminal") {
            if !isRepeat {
                DispatchQueue.main.async { handleTrigger(mode: "natural-language-terminal") }
            }
            return nil
        }
        if flags == [.maskCommand, .maskShift] && activeModes.contains("fix-this-error") {
            if !isRepeat {
                DispatchQueue.main.async { handleTrigger(mode: "fix-this-error") }
            }
            return nil
        }
        return Unmanaged.passUnretained(event)
    },
    userInfo: nil
)
guard let keyTap = tap else { exit(3) }
CFRunLoopAddSource(CFRunLoopGetMain(), CFMachPortCreateRunLoopSource(nil, keyTap, 0), .commonModes)

// Listen for NDJSON control commands from Electron main on stdin.
DispatchQueue.global(qos: .userInteractive).async {
    while let line = readLine(strippingNewline: true) {
        guard let data = line.data(using: .utf8),
              let json = (try? JSONSerialization.jsonObject(with: data, options: [])) as? [String: Any],
              let type = json["type"] as? String else { continue }
        DispatchQueue.main.async {
            switch type {
            case "set-modes":
                if let list = json["modes"] as? [String] {
                    activeModes = Set(list)
                }
            case "insert":
                if let command = json["command"] as? String {
                    pasteCommandIntoGhostty(command: command, target: target, pid: pid, application: application) { ok in
                        emitJson(["type": "inserted", "ok": ok])
                    }
                }
            case "focus-ghostty":
                focusGhostty(target: target, application: application)
            default:
                break
            }
        }
    }
    DispatchQueue.main.async { exit(0) }
}

let exits = [pid, parent].map { id in
    let source = DispatchSource.makeProcessSource(identifier: id, eventMask: .exit, queue: .main)
    source.setEventHandler { exit(0) }
    source.resume()
    return source
}
guard !target.isTerminated, getppid() == parent else { exit(0) }
FileHandle.standardOutput.write(Data("ready\n".utf8))
RunLoop.main.run()
