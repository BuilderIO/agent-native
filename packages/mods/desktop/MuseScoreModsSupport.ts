// @effect-diagnostics nodeBuiltinImport:off -- Electron main installs and removes isolated MuseScore QML plugins.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { privateDirectory } from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalModSpec,
  NativeExternalStoredState,
} from "./nativeTypes.ts";

export const MUSESCORE_FIND_PARALLELS_MOD_ID = "find-parallels";
export const MUSESCORE_CHECK_PAGE_TURNS_MOD_ID = "check-page-turns";

export const MUSESCORE_FIND_PARALLELS_FILENAME =
  "agent-native-find-parallels.qml";
export const MUSESCORE_CHECK_PAGE_TURNS_FILENAME =
  "agent-native-check-page-turns.qml";

export const MUSESCORE_FIND_PARALLELS_URI = `musescore://extensions/v1/${MUSESCORE_FIND_PARALLELS_FILENAME}`;
export const MUSESCORE_CHECK_PAGE_TURNS_URI = `musescore://extensions/v1/${MUSESCORE_CHECK_PAGE_TURNS_FILENAME}`;

export const MUSESCORE_MOD_SPECS: readonly NativeExternalModSpec[] = [
  {
    id: MUSESCORE_FIND_PARALLELS_MOD_ID,
    name: "Find parallels",
    summary:
      "Analyze two selected monophonic parts at shared note attacks for parallel 5ths and octaves and step through suspect pairs using native selection.",
  },
  {
    id: MUSESCORE_CHECK_PAGE_TURNS_MOD_ID,
    name: "Check page turns",
    summary: "Jump to part page breaks with too little rest to turn the page.",
  },
];

interface MuseScoreExtensionActionConfig {
  readonly code: string;
  readonly exec_point: string;
}

interface MuseScoreExtensionConfigEntry {
  readonly uri: string;
  readonly actions: readonly MuseScoreExtensionActionConfig[];
}

export interface SharedAttackPoint {
  readonly tick: number;
  readonly measureNo: number;
  readonly pitchA: number;
  readonly pitchB: number;
  readonly tiedA?: boolean;
  readonly tiedB?: boolean;
  readonly restAfter?: boolean;
}

export interface ParallelIntervalFinding {
  readonly kind: "Parallel 5th" | "Parallel octave" | "Parallel unison";
  readonly fromTick: number;
  readonly toTick: number;
  readonly fromMeasure: number;
  readonly toMeasure: number;
}

export function findParallelIntervals(
  attacks: readonly SharedAttackPoint[],
): ParallelIntervalFinding[] {
  const findings: ParallelIntervalFinding[] = [];
  let prev: SharedAttackPoint | null = null;
  for (const cur of attacks) {
    if (cur.tiedA || cur.tiedB) {
      if (cur.restAfter) prev = null;
      continue;
    }
    if (prev !== null) {
      const dA = cur.pitchA - prev.pitchA;
      const dB = cur.pitchB - prev.pitchB;
      const sameDirection = dA !== 0 && dB !== 0 && dA > 0 === dB > 0;
      if (sameDirection) {
        const diffPrev = Math.abs(prev.pitchA - prev.pitchB);
        const diffCur = Math.abs(cur.pitchA - cur.pitchB);
        const modPrev = diffPrev % 12;
        const modCur = diffCur % 12;
        if (modPrev === 7 && modCur === 7) {
          findings.push({
            kind: "Parallel 5th",
            fromTick: prev.tick,
            toTick: cur.tick,
            fromMeasure: prev.measureNo,
            toMeasure: cur.measureNo,
          });
        } else if (modPrev === 0 && modCur === 0) {
          findings.push({
            kind:
              diffPrev === 0 && diffCur === 0
                ? "Parallel unison"
                : "Parallel octave",
            fromTick: prev.tick,
            toTick: cur.tick,
            fromMeasure: prev.measureNo,
            toMeasure: cur.measureNo,
          });
        }
      }
    }
    prev = cur.restAfter ? null : cur;
  }
  return findings;
}

export interface PageTurnBoundary {
  readonly pageFrom: number;
  readonly pageTo: number;
  readonly measureFrom: number;
  readonly measureTo: number;
  readonly trailingRestBeats: number;
  readonly leadingRestBeats: number;
  readonly tiedAcrossBreak?: boolean;
}

export interface PageTurnFinding {
  readonly pageFrom: number;
  readonly pageTo: number;
  readonly measureFrom: number;
  readonly measureTo: number;
  readonly totalRestBeats: number;
  readonly tiedAcrossBreak: boolean;
}

export function findTightPageTurns(
  boundaries: readonly PageTurnBoundary[],
  options?: {
    readonly minRestBeats?: number;
    readonly oddToEvenOnly?: boolean;
  },
): PageTurnFinding[] {
  const minRestBeats = options?.minRestBeats ?? 4;
  const oddToEvenOnly = options?.oddToEvenOnly ?? false;
  const findings: PageTurnFinding[] = [];
  for (const boundary of boundaries) {
    if (oddToEvenOnly && boundary.pageFrom % 2 !== 1) continue;
    const tied = boundary.tiedAcrossBreak === true;
    const totalRestBeats = tied
      ? 0
      : Math.max(0, boundary.trailingRestBeats) +
        Math.max(0, boundary.leadingRestBeats);
    if (tied || totalRestBeats + 1e-6 < minRestBeats) {
      findings.push({
        pageFrom: boundary.pageFrom,
        pageTo: boundary.pageTo,
        measureFrom: boundary.measureFrom,
        measureTo: boundary.measureTo,
        totalRestBeats: Math.round(totalRestBeats * 100) / 100,
        tiedAcrossBreak: tied,
      });
    }
  }
  return findings;
}

export function buildFindParallelsQml(): string {
  return `import QtQuick
import QtQuick.Layouts
import Muse.Ui
import Muse.UiComponents as MU
import MuseScore 3.0

MuseScore {
    id: root
    version: "4.7"
    title: "Find parallels"
    description: "Analyze two selected monophonic parts at shared note attacks for parallel 5ths and octaves and step through suspect pairs using native selection."
    pluginType: "dialog"
    requiresScore: true
    width: 560
    height: 410

    property var staffOptions: []
    property int staffCount: 0
    property int staffA: 0
    property int staffB: 1
    property string staffALabel: "Staff 1"
    property string staffBLabel: "Staff 2"
    property var findings: []
    property int currentIndex: -1
    property string statusMessage: ""
    property int skippedPolyphonic: 0
    property bool scanRangeOnly: false
    property int rangeStartTick: 0
    property int rangeEndTick: -1

    function noteName(note) {
        if (!note) return "?";
        var names = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
        var tpcNames = {
            6: "Fb", 7: "Cb", 8: "Gb", 9: "Db", 10: "Ab", 11: "Eb", 12: "Bb",
            13: "F", 14: "C", 15: "G", 16: "D", 17: "A", 18: "E", 19: "B",
            20: "F#", 21: "C#", 22: "G#", 23: "D#", 24: "A#", 25: "E#", 26: "B#"
        };
        var label = tpcNames[note.tpc] !== undefined ? tpcNames[note.tpc] : names[((note.pitch % 12) + 12) % 12];
        var octave = Math.floor(note.pitch / 12) - 1;
        return label + octave;
    }

    function staffLabel(idx) {
        if (!curScore) return "Staff " + (idx + 1);
        var staff = curScore.staves[idx];
        var partName = staff && staff.part ? (staff.part.longName || staff.part.partName || "") : "";
        partName = partName.replace(/\\s+/g, " ").trim();
        if (partName.length > 0) return partName + " (Staff " + (idx + 1) + ")";
        return "Staff " + (idx + 1);
    }

    function refreshStaffLabels() {
        staffALabel = staffLabel(staffA);
        staffBLabel = staffLabel(staffB);
    }

    function buildStaffList() {
        var opts = [];
        if (!curScore) {
            staffCount = 0;
            return opts;
        }
        staffCount = curScore.nstaves;
        for (var i = 0; i < curScore.nstaves; ++i) {
            opts.push({ index: i, label: staffLabel(i) });
        }
        return opts;
    }

    function detectInitialStaves() {
        scanRangeOnly = false;
        rangeStartTick = 0;
        rangeEndTick = -1;
        if (!curScore || curScore.nstaves < 2) {
            staffA = 0;
            staffB = 0;
            refreshStaffLabels();
            return;
        }
        var sel = curScore.selection;
        if (sel && sel.isRange && sel.endStaff - sel.startStaff >= 2) {
            staffA = sel.startStaff;
            staffB = sel.startStaff + 1;
            if (sel.startSegment) {
                scanRangeOnly = true;
                rangeStartTick = sel.startSegment.tick;
                rangeEndTick = sel.endSegment ? sel.endSegment.tick : -1;
            }
            refreshStaffLabels();
            return;
        }
        if (sel && sel.elements && sel.elements.length > 0) {
            var seen = {};
            var list = [];
            for (var i = 0; i < sel.elements.length; ++i) {
                var el = sel.elements[i];
                if (!el || el.track === undefined || el.track < 0) continue;
                var st = Math.floor(el.track / 4);
                if (st >= 0 && st < curScore.nstaves && !seen[st]) {
                    seen[st] = true;
                    list.push(st);
                }
            }
            list.sort(function(a, b) { return a - b; });
            if (list.length >= 2) {
                staffA = list[0];
                staffB = list[1];
                refreshStaffLabels();
                return;
            }
        }
        staffA = 0;
        staffB = 1;
        refreshStaffLabels();
    }

    function analyzeScore() {
        findings = [];
        currentIndex = -1;
        skippedPolyphonic = 0;
        refreshStaffLabels();
        if (!curScore) {
            statusMessage = "Open a score to check for parallel 5ths and octaves.";
            return;
        }
        if (curScore.nstaves < 2) {
            statusMessage = "This score has only 1 staff. Select two monophonic parts to compare.";
            return;
        }
        if (staffA === staffB) {
            statusMessage = "Choose two different staves to compare.";
            return;
        }

        var trackA = staffA * 4;
        var trackB = staffB * 4;
        var found = [];
        var prev = null;
        var measureIndex = 0;
        var measure = curScore.firstMeasure;

        while (measure) {
            measureIndex += 1;
            // MuseScore 4 Measure.no is 0-based in the engraving API.
            var displayMeasure = (measure.no !== undefined && measure.no >= 0)
                ? (measure.no + 1 + (measure.noOffset || 0))
                : measureIndex;
            var seg = measure.firstSegment;
            while (seg) {
                if (seg.segmentType === Segment.ChordRest) {
                    var tick = seg.tick;
                    var inRange = !scanRangeOnly || (tick >= rangeStartTick && (rangeEndTick < 0 || tick < rangeEndTick));
                    if (inRange) {
                        var elA = seg.elementAt(trackA);
                        var elB = seg.elementAt(trackB);
                        if ((elA && elA.type === Element.REST) || (elB && elB.type === Element.REST)) {
                            prev = null;
                        } else if (elA && elB && elA.type === Element.CHORD && elB.type === Element.CHORD) {
                            if (elA.notes.length !== 1 || elB.notes.length !== 1) {
                                skippedPolyphonic += 1;
                                prev = null;
                            } else {
                                var noteA = elA.notes[0];
                                var noteB = elB.notes[0];
                                if (!noteA.tieBack && !noteB.tieBack) {
                                    var cur = {
                                        tick: tick,
                                        measureNo: displayMeasure,
                                        noteA: noteA,
                                        noteB: noteB,
                                        pitchA: noteA.pitch,
                                        pitchB: noteB.pitch,
                                        labelA: noteName(noteA),
                                        labelB: noteName(noteB)
                                    };
                                    if (prev !== null) {
                                        var dA = cur.pitchA - prev.pitchA;
                                        var dB = cur.pitchB - prev.pitchB;
                                        var sameDir = dA !== 0 && dB !== 0 && ((dA > 0 && dB > 0) || (dA < 0 && dB < 0));
                                        if (sameDir) {
                                            var diffPrev = Math.abs(prev.pitchA - prev.pitchB);
                                            var diffCur = Math.abs(cur.pitchA - cur.pitchB);
                                            var modPrev = diffPrev % 12;
                                            var modCur = diffCur % 12;
                                            var kind = "";
                                            if (modPrev === 7 && modCur === 7) {
                                                kind = "Parallel 5th";
                                            } else if (modPrev === 0 && modCur === 0) {
                                                kind = (diffPrev === 0 && diffCur === 0) ? "Parallel unison" : "Parallel octave";
                                            }
                                            if (kind.length > 0) {
                                                var loc = prev.measureNo === cur.measureNo
                                                    ? ("m. " + cur.measureNo)
                                                    : ("m. " + prev.measureNo + " -> m. " + cur.measureNo);
                                                found.push({
                                                    kind: kind,
                                                    location: loc,
                                                    detail: prev.labelA + "/" + prev.labelB + " -> " + cur.labelA + "/" + cur.labelB,
                                                    notes: [prev.noteA, prev.noteB, cur.noteA, cur.noteB]
                                                });
                                            }
                                        }
                                    }
                                    prev = cur;
                                }
                            }
                        }
                    }
                }
                seg = seg.nextInMeasure;
            }
            measure = measure.nextMeasure;
        }

        findings = found;
        var scopeText = scanRangeOnly ? "selected range" : "full score";
        if (found.length === 0) {
            statusMessage = "No parallel 5ths or octaves found in " + scopeText + ".";
        } else {
            statusMessage = found.length + (found.length === 1 ? " suspect pair" : " suspect pairs") + " found in " + scopeText + ". Stepping uses native selection only.";
            selectFinding(0);
        }
    }

    function selectFinding(idx) {
        if (!curScore || idx < 0 || idx >= findings.length) return;
        currentIndex = idx;
        var item = findings[idx];
        if (item.notes[0]) {
            curScore.selection.clear();
            curScore.selection.select(item.notes[0], false);
            cmd("next-element");
            cmd("prev-element");
        }
        curScore.selection.clear();
        for (var i = 0; i < item.notes.length; ++i) {
            if (item.notes[i]) {
                curScore.selection.select(item.notes[i], i > 0);
            }
        }
    }

    function stepFinding(delta) {
        if (findings.length === 0) return;
        var next = (currentIndex + delta + findings.length) % findings.length;
        selectFinding(next);
    }

    onRun: {
        staffOptions = buildStaffList();
        detectInitialStaves();
        analyzeScore();
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 16
        spacing: 10

        MU.StyledTextLabel {
            Layout.fillWidth: true
            text: "Find parallels"
            font: ui.theme.largeBodyBoldFont
            horizontalAlignment: Text.AlignLeft
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            visible: staffCount >= 2

            MU.StyledTextLabel {
                text: "Parts:"
                horizontalAlignment: Text.AlignLeft
            }
            MU.FlatButton {
                Layout.fillWidth: true
                Layout.minimumWidth: 120
                text: staffALabel
                onClicked: {
                    if (staffCount < 2) return;
                    var next = (staffA + 1) % staffCount;
                    if (next === staffB) next = (next + 1) % staffCount;
                    staffA = next;
                    scanRangeOnly = false;
                    analyzeScore();
                }
            }
            MU.StyledTextLabel {
                text: "vs"
            }
            MU.FlatButton {
                Layout.fillWidth: true
                Layout.minimumWidth: 120
                text: staffBLabel
                onClicked: {
                    if (staffCount < 2) return;
                    var next = (staffB + 1) % staffCount;
                    if (next === staffA) next = (next + 1) % staffCount;
                    staffB = next;
                    scanRangeOnly = false;
                    analyzeScore();
                }
            }
        }

        MU.StyledTextLabel {
            Layout.fillWidth: true
            text: statusMessage + (skippedPolyphonic > 0 ? (" (" + skippedPolyphonic + " polyphonic chords skipped)") : "")
            wrapMode: Text.WordWrap
            horizontalAlignment: Text.AlignLeft
        }

        Rectangle {
            Layout.fillWidth: true
            Layout.fillHeight: true
            radius: 4
            color: ui.theme.backgroundSecondaryColor
            border.width: 1
            border.color: ui.theme.strokeColor

            MU.StyledListView {
                id: resultsList
                anchors.fill: parent
                anchors.margins: 6
                spacing: 4
                model: findings
                clip: true

                delegate: Rectangle {
                    width: resultsList.width
                    height: 36
                    radius: 4
                    color: index === currentIndex
                        ? Qt.rgba(ui.theme.accentColor.r, ui.theme.accentColor.g, ui.theme.accentColor.b, 0.22)
                        : "transparent"

                    Rectangle {
                        visible: index === currentIndex
                        width: 3
                        anchors.top: parent.top
                        anchors.bottom: parent.bottom
                        anchors.left: parent.left
                        radius: 2
                        color: ui.theme.accentColor
                    }

                    MouseArea {
                        anchors.fill: parent
                        onClicked: selectFinding(index)
                    }

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 10
                        anchors.rightMargin: 10
                        spacing: 10

                        MU.StyledTextLabel {
                            text: (index + 1) + ". " + modelData.kind
                            font: ui.theme.bodyBoldFont
                            horizontalAlignment: Text.AlignLeft
                        }
                        MU.StyledTextLabel {
                            text: modelData.location
                            horizontalAlignment: Text.AlignLeft
                        }
                        Item { Layout.fillWidth: true }
                        MU.StyledTextLabel {
                            text: modelData.detail
                            horizontalAlignment: Text.AlignRight
                        }
                    }
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8

            MU.FlatButton {
                Layout.preferredWidth: 88
                text: "Previous"
                enabled: findings.length > 0
                onClicked: stepFinding(-1)
            }
            MU.FlatButton {
                Layout.preferredWidth: 88
                text: "Next"
                accentButton: findings.length > 0
                enabled: findings.length > 0
                onClicked: stepFinding(1)
            }
            Item { Layout.fillWidth: true }
            MU.FlatButton {
                Layout.preferredWidth: 84
                text: "Rescan"
                onClicked: {
                    staffOptions = buildStaffList();
                    detectInitialStaves();
                    analyzeScore();
                }
            }
            MU.FlatButton {
                Layout.preferredWidth: 78
                text: "Close"
                onClicked: quit()
            }
        }
    }
}
`;
}

export function buildCheckPageTurnsQml(): string {
  return `import QtQuick
import QtQuick.Layouts
import Muse.Ui
import Muse.UiComponents as MU
import MuseScore 3.0

MuseScore {
    id: root
    version: "4.7"
    title: "Check page turns"
    description: "Jump to part page breaks with too little rest to turn the page."
    pluginType: "dialog"
    requiresScore: true
    width: 560
    height: 420

    property double minRestBeats: 4.0
    property bool oddToEvenOnly: false
    property int staffCount: 0
    property int targetStaff: 0
    property string targetStaffLabel: "Staff 1"
    property var findings: []
    property int currentIndex: -1
    property string statusMessage: ""
    property int pageBreaksChecked: 0

    function ticksPerQuarter() {
        return (typeof division === "number" && division > 0) ? division : 480;
    }

    function staffLabel(idx) {
        if (!curScore) return "Staff " + (idx + 1);
        var staff = curScore.staves[idx];
        var partName = staff && staff.part ? (staff.part.longName || staff.part.partName || "") : "";
        partName = partName.replace(/\\s+/g, " ").trim();
        if (partName.length > 0) return partName + " (Staff " + (idx + 1) + ")";
        return "Staff " + (idx + 1);
    }

    function detectTargetStaff() {
        if (!curScore) {
            staffCount = 0;
            targetStaff = 0;
            targetStaffLabel = "Staff 1";
            return;
        }
        staffCount = curScore.nstaves;
        if (curScore.nstaves <= 1) {
            targetStaff = 0;
            targetStaffLabel = staffLabel(0);
            return;
        }
        var sel = curScore.selection;
        if (sel && sel.isRange && sel.startStaff >= 0 && sel.startStaff < curScore.nstaves) {
            targetStaff = sel.startStaff;
            targetStaffLabel = staffLabel(targetStaff);
            return;
        }
        if (sel && sel.elements && sel.elements.length > 0) {
            var el = sel.elements[0];
            if (el && el.track !== undefined && el.track >= 0) {
                var st = Math.floor(el.track / 4);
                if (st >= 0 && st < curScore.nstaves) {
                    targetStaff = st;
                    targetStaffLabel = staffLabel(targetStaff);
                    return;
                }
            }
        }
        targetStaff = 0;
        targetStaffLabel = staffLabel(0);
    }

    function measureDisplayNo(measure, fallback) {
        if (!measure) return fallback;
        // MuseScore 4 Measure.no is 0-based in the engraving API.
        if (measure.no !== undefined && measure.no >= 0) {
            return measure.no + 1 + (measure.noOffset || 0);
        }
        return fallback;
    }

    function measureInfoForStaff(measure, staffIdx) {
        var track = staffIdx * 4;
        var seg = measure ? measure.firstSegment : null;
        var items = [];
        var measureStart = measure && measure.tick ? measure.tick.ticks : 0;
        var measureLen = measure && measure.ticks ? measure.ticks.ticks : ticksPerQuarter() * 4;
        var measureEnd = measureStart + measureLen;

        while (seg) {
            if (seg.segmentType === Segment.ChordRest) {
                var el = seg.elementAt(track);
                if (el && (el.type === Element.CHORD || el.type === Element.REST)) {
                    var tiedForward = false;
                    if (el.type === Element.CHORD && el.notes) {
                        for (var n = 0; n < el.notes.length; ++n) {
                            if (el.notes[n] && el.notes[n].tieForward) {
                                tiedForward = true;
                                break;
                            }
                        }
                    }
                    items.push({
                        tick: seg.tick,
                        isRest: el.type === Element.REST,
                        tiedForward: tiedForward,
                        element: el
                    });
                }
            }
            seg = seg.nextInMeasure;
        }

        for (var i = 0; i < items.length; ++i) {
            var nextTick = (i + 1 < items.length) ? items[i + 1].tick : measureEnd;
            items[i].spanTicks = Math.max(0, nextTick - items[i].tick);
        }
        return {
            startTick: measureStart,
            endTick: measureEnd,
            lengthTicks: measureLen,
            items: items
        };
    }

    function measureTrailingRest(lastMeasure, staffIdx) {
        var ticks = 0;
        var tiedAcross = false;
        var targetElement = null;
        var m = lastMeasure;
        var steps = 0;
        while (m && steps < 6) {
            var info = measureInfoForStaff(m, staffIdx);
            if (steps === 0 && info.items.length > 0) {
                var lastItem = info.items[info.items.length - 1];
                targetElement = (lastItem.element && lastItem.element.type === Element.CHORD && lastItem.element.notes && lastItem.element.notes.length > 0)
                    ? lastItem.element.notes[0]
                    : lastItem.element;
            }
            if (info.items.length === 0) {
                ticks += info.lengthTicks;
            } else {
                var hitChord = false;
                for (var i = info.items.length - 1; i >= 0; --i) {
                    var item = info.items[i];
                    if (item.isRest) {
                        ticks += item.spanTicks;
                    } else {
                        if (steps === 0 && i === info.items.length - 1 && item.tiedForward) {
                            tiedAcross = true;
                        }
                        hitChord = true;
                        break;
                    }
                }
                if (hitChord) break;
            }
            m = m.prevMeasure;
            steps += 1;
        }
        return { ticks: tiedAcross ? 0 : ticks, tiedAcross: tiedAcross, targetElement: targetElement };
    }

    function measureLeadingRest(firstMeasure, staffIdx) {
        var ticks = 0;
        var m = firstMeasure;
        var steps = 0;
        while (m && steps < 6) {
            var info = measureInfoForStaff(m, staffIdx);
            if (info.items.length === 0) {
                ticks += info.lengthTicks;
            } else {
                var hitChord = false;
                for (var i = 0; i < info.items.length; ++i) {
                    var item = info.items[i];
                    if (item.isRest) {
                        ticks += item.spanTicks;
                    } else {
                        hitChord = true;
                        break;
                    }
                }
                if (hitChord) break;
            }
            m = m.nextMeasure;
            steps += 1;
        }
        return ticks;
    }

    function pageFirstMeasure(page) {
        if (!page || !page.systems) return null;
        for (var i = 0; i < page.systems.length; ++i) {
            if (page.systems[i] && page.systems[i].firstMeasure) {
                return page.systems[i].firstMeasure;
            }
        }
        return null;
    }

    function pageLastMeasure(page) {
        if (!page || !page.systems) return null;
        for (var i = page.systems.length - 1; i >= 0; --i) {
            if (page.systems[i] && page.systems[i].lastMeasure) {
                return page.systems[i].lastMeasure;
            }
        }
        return null;
    }

    function formatBeats(value) {
        var rounded = Math.round(value * 10) / 10;
        return rounded.toFixed(1) + (rounded === 1.0 ? " beat" : " beats");
    }

    function analyzePageTurns() {
        findings = [];
        currentIndex = -1;
        pageBreaksChecked = 0;
        if (!curScore) {
            statusMessage = "Open a score or part to check page turns.";
            return;
        }
        var pages = curScore.pages;
        if (!pages || pages.length < 2) {
            statusMessage = "This layout fits on 1 page. No page turns to check.";
            return;
        }

        var tpq = ticksPerQuarter();
        var offset = curScore.pageNumberOffset || 0;
        var found = [];

        for (var p = 0; p < pages.length - 1; ++p) {
            var pageA = pages[p];
            var pageB = pages[p + 1];
            var pageNumA = (pageA.pageNumber !== undefined ? pageA.pageNumber : p) + 1 + offset;
            var pageNumB = (pageB.pageNumber !== undefined ? pageB.pageNumber : (p + 1)) + 1 + offset;
            if (oddToEvenOnly && (pageNumA % 2 !== 1)) {
                continue;
            }
            var lastM = pageLastMeasure(pageA);
            var firstM = pageFirstMeasure(pageB);
            if (!lastM || !firstM) continue;
            pageBreaksChecked += 1;

            var trailing = measureTrailingRest(lastM, targetStaff);
            var leadingTicks = trailing.tiedAcross ? 0 : measureLeadingRest(firstM, targetStaff);
            var totalBeats = trailing.tiedAcross ? 0 : ((trailing.ticks + leadingTicks) / tpq);

            if (trailing.tiedAcross || totalBeats + 0.0001 < minRestBeats) {
                var mFrom = measureDisplayNo(lastM, p + 1);
                var mTo = measureDisplayNo(firstM, mFrom + 1);
                var reason = trailing.tiedAcross
                    ? "Tied across break (0.0 beats)"
                    : (formatBeats(totalBeats) + " rest");
                found.push({
                    pageLabel: "Page " + pageNumA + " -> " + pageNumB,
                    measureLabel: "m. " + mFrom + " -> m. " + mTo,
                    detail: reason,
                    startTick: lastM.tick.ticks,
                    endTick: lastM.tick.ticks + lastM.ticks.ticks,
                    staffIdx: targetStaff,
                    targetElement: trailing.targetElement
                });
            }
        }

        findings = found;
        if (pageBreaksChecked === 0) {
            statusMessage = "No matching page breaks to check on this layout.";
        } else if (found.length === 0) {
            statusMessage = "All " + pageBreaksChecked + " page turns have at least " + formatBeats(minRestBeats) + " of rest.";
        } else {
            statusMessage = found.length + " of " + pageBreaksChecked + " page turns have less than " + formatBeats(minRestBeats) + " of rest.";
            selectTurn(0);
        }
    }

    function selectTurn(idx) {
        if (!curScore || idx < 0 || idx >= findings.length) return;
        currentIndex = idx;
        var item = findings[idx];
        curScore.selection.clear();
        if (item.targetElement) {
            curScore.selection.select(item.targetElement, false);
            cmd("prev-element");
            cmd("next-element");
            curScore.selection.clear();
            curScore.selection.select(item.targetElement, false);
        } else {
            curScore.selection.selectRange(item.startTick, item.endTick, item.staffIdx, item.staffIdx + 1);
        }
    }

    function stepTurn(delta) {
        if (findings.length === 0) return;
        var next = (currentIndex + delta + findings.length) % findings.length;
        selectTurn(next);
    }

    onRun: {
        detectTargetStaff();
        analyzePageTurns();
    }

    ColumnLayout {
        anchors.fill: parent
        anchors.margins: 16
        spacing: 10

        MU.StyledTextLabel {
            Layout.fillWidth: true
            text: "Check page turns"
            font: ui.theme.largeBodyBoldFont
            horizontalAlignment: Text.AlignLeft
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8

            MU.StyledTextLabel {
                text: "Minimum rest:"
                horizontalAlignment: Text.AlignLeft
            }
            Repeater {
                model: [2, 4, 6, 8]
                MU.FlatButton {
                    Layout.preferredWidth: 74
                    text: modelData + " beats"
                    accentButton: Math.abs(minRestBeats - modelData) < 0.01
                    onClicked: {
                        minRestBeats = modelData;
                        analyzePageTurns();
                    }
                }
            }
            Item { Layout.fillWidth: true }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 10

            MU.CheckBox {
                text: "Odd-to-even pages only"
                checked: oddToEvenOnly
                onClicked: {
                    oddToEvenOnly = !oddToEvenOnly;
                    analyzePageTurns();
                }
            }
            Item { Layout.fillWidth: true }
            MU.FlatButton {
                visible: staffCount > 1
                Layout.preferredWidth: 160
                text: targetStaffLabel
                onClicked: {
                    if (staffCount <= 1) return;
                    targetStaff = (targetStaff + 1) % staffCount;
                    targetStaffLabel = staffLabel(targetStaff);
                    analyzePageTurns();
                }
            }
        }

        MU.StyledTextLabel {
            Layout.fillWidth: true
            text: statusMessage
            wrapMode: Text.WordWrap
            horizontalAlignment: Text.AlignLeft
        }

        Rectangle {
            Layout.fillWidth: true
            Layout.fillHeight: true
            radius: 4
            color: ui.theme.backgroundSecondaryColor
            border.width: 1
            border.color: ui.theme.strokeColor

            MU.StyledListView {
                id: turnsList
                anchors.fill: parent
                anchors.margins: 6
                spacing: 4
                model: findings
                clip: true

                delegate: Rectangle {
                    width: turnsList.width
                    height: 36
                    radius: 4
                    color: index === currentIndex
                        ? Qt.rgba(ui.theme.accentColor.r, ui.theme.accentColor.g, ui.theme.accentColor.b, 0.22)
                        : "transparent"

                    Rectangle {
                        visible: index === currentIndex
                        width: 3
                        anchors.top: parent.top
                        anchors.bottom: parent.bottom
                        anchors.left: parent.left
                        radius: 2
                        color: ui.theme.accentColor
                    }

                    MouseArea {
                        anchors.fill: parent
                        onClicked: selectTurn(index)
                    }

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 10
                        anchors.rightMargin: 10
                        spacing: 10

                        MU.StyledTextLabel {
                            text: modelData.pageLabel
                            font: ui.theme.bodyBoldFont
                            horizontalAlignment: Text.AlignLeft
                        }
                        MU.StyledTextLabel {
                            text: modelData.measureLabel
                            horizontalAlignment: Text.AlignLeft
                        }
                        Item { Layout.fillWidth: true }
                        MU.StyledTextLabel {
                            text: modelData.detail
                            horizontalAlignment: Text.AlignRight
                        }
                    }
                }
            }
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8

            MU.FlatButton {
                Layout.preferredWidth: 88
                text: "Previous"
                enabled: findings.length > 0
                onClicked: stepTurn(-1)
            }
            MU.FlatButton {
                Layout.preferredWidth: 88
                text: "Next"
                accentButton: findings.length > 0
                enabled: findings.length > 0
                onClicked: stepTurn(1)
            }
            Item { Layout.fillWidth: true }
            MU.FlatButton {
                Layout.preferredWidth: 84
                text: "Rescan"
                onClicked: {
                    detectTargetStaff();
                    analyzePageTurns();
                }
            }
            MU.FlatButton {
                Layout.preferredWidth: 78
                text: "Close"
                onClicked: quit()
            }
        }
    }
}
`;
}

const MANAGED_PLUGINS = [
  {
    id: MUSESCORE_FIND_PARALLELS_MOD_ID,
    filename: MUSESCORE_FIND_PARALLELS_FILENAME,
    uri: MUSESCORE_FIND_PARALLELS_URI,
    build: buildFindParallelsQml,
  },
  {
    id: MUSESCORE_CHECK_PAGE_TURNS_MOD_ID,
    filename: MUSESCORE_CHECK_PAGE_TURNS_FILENAME,
    uri: MUSESCORE_CHECK_PAGE_TURNS_URI,
    build: buildCheckPageTurnsQml,
  },
] as const;

const MANAGED_URIS = new Set<string>(
  MANAGED_PLUGINS.map((plugin) => plugin.uri),
);

export function museScorePluginsDir(profile: string): string {
  return NodePath.join(profile, "Documents", "MuseScore4", "Plugins");
}

export function museScoreExtensionsConfigPath(profile: string): string {
  return NodePath.join(
    profile,
    "Library",
    "Application Support",
    "MuseScore",
    "MuseScore4",
    "extensions",
    "config.json",
  );
}

async function ensurePrivatePath(
  root: string,
  segments: readonly string[],
): Promise<string> {
  let current = root;
  for (const segment of segments) {
    current = NodePath.join(current, segment);
    await privateDirectory(current);
  }
  return current;
}

async function inspectPath(filePath: string) {
  return NodeFSP.lstat(filePath).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  });
}

async function atomicWritePrivateFile(
  filePath: string,
  content: string,
): Promise<void> {
  const existing = await inspectPath(filePath);
  if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
    throw new Error(
      `MuseScore managed path ${NodePath.basename(filePath)} must be a regular file.`,
    );
  }
  const temp = NodePath.join(
    NodePath.dirname(filePath),
    `.${NodePath.basename(filePath)}.${NodeCrypto.randomUUID()}`,
  );
  try {
    await NodeFSP.writeFile(temp, content, { flag: "wx", mode: 0o600 });
    await NodeFSP.rename(temp, filePath);
  } finally {
    await NodeFSP.rm(temp, { force: true }).catch(() => {});
  }
}

async function removeManagedFileIfPresent(filePath: string): Promise<void> {
  const stat = await inspectPath(filePath);
  if (!stat) return;
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(
      `MuseScore managed path ${NodePath.basename(filePath)} must be a regular file.`,
    );
  }
  await NodeFSP.unlink(filePath);
}

function parseExtensionConfig(raw: string): MuseScoreExtensionConfigEntry[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Could not parse MuseScore extensions/config.json as JSON.",
    );
  }
  if (!Array.isArray(parsed)) {
    throw new Error(
      "Expected MuseScore extensions/config.json to contain a JSON array.",
    );
  }
  const entries: MuseScoreExtensionConfigEntry[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Invalid entry in MuseScore extensions/config.json.");
    }
    const record = item as Record<string, unknown>;
    if (typeof record.uri !== "string" || !Array.isArray(record.actions)) {
      throw new Error(
        "Invalid extension entry in MuseScore extensions/config.json.",
      );
    }
    entries.push(item as MuseScoreExtensionConfigEntry);
  }
  return entries;
}

export async function syncMuseScoreMods(
  profile: string,
  enabled: ReadonlySet<string>,
  state: NativeExternalStoredState,
): Promise<NativeExternalStoredState> {
  const anyEnabled = MANAGED_PLUGINS.some((plugin) => enabled.has(plugin.id));
  const hadManagedState =
    Boolean(state.managedFileCreated) || state.enabledMods.length > 0;
  const pluginsDir = museScorePluginsDir(profile);
  const configPath = museScoreExtensionsConfigPath(profile);

  // Skip creating extra MuseScore subdirectories when no mods are enabled and none were ever managed.
  if (!anyEnabled && !hadManagedState) {
    const existingPluginFiles = await Promise.all(
      MANAGED_PLUGINS.map((plugin) =>
        inspectPath(NodePath.join(pluginsDir, plugin.filename)),
      ),
    );
    if (existingPluginFiles.every((stat) => stat === undefined)) {
      return state;
    }
  }

  await ensurePrivatePath(profile, ["Documents", "MuseScore4", "Plugins"]);
  await ensurePrivatePath(profile, [
    "Library",
    "Application Support",
    "MuseScore",
    "MuseScore4",
    "extensions",
  ]);

  for (const plugin of MANAGED_PLUGINS) {
    const pluginPath = NodePath.join(pluginsDir, plugin.filename);
    if (enabled.has(plugin.id)) {
      await atomicWritePrivateFile(pluginPath, plugin.build());
    } else {
      await removeManagedFileIfPresent(pluginPath);
    }
  }

  const configStat = await inspectPath(configPath);
  if (configStat && (configStat.isSymbolicLink() || !configStat.isFile())) {
    throw new Error("MuseScore extensions/config.json must be a regular file.");
  }
  const configExisted = Boolean(configStat);
  const existingEntries = configExisted
    ? parseExtensionConfig(await NodeFSP.readFile(configPath, "utf8"))
    : [];
  const preservedEntries = existingEntries.filter(
    (entry) => !MANAGED_URIS.has(entry.uri),
  );
  const managedEntries: MuseScoreExtensionConfigEntry[] =
    MANAGED_PLUGINS.filter((plugin) => enabled.has(plugin.id)).map(
      (plugin) => ({
        uri: plugin.uri,
        actions: [{ code: "main", exec_point: "manually" }],
      }),
    );
  const nextEntries = [...preservedEntries, ...managedEntries];
  const createdByUs =
    state.managedFileCreated === true ||
    (!configExisted && managedEntries.length > 0);

  if (nextEntries.length === 0 && createdByUs) {
    await removeManagedFileIfPresent(configPath);
    return {
      ...state,
      managedFileCreated: undefined,
    };
  }
  if (configExisted || managedEntries.length > 0) {
    await atomicWritePrivateFile(
      configPath,
      JSON.stringify(nextEntries, null, 2) + "\n",
    );
  }
  return {
    ...state,
    managedFileCreated: managedEntries.length > 0 ? createdByUs : undefined,
  };
}
