# Grouping and compressing photos on Mac

On December 21, 2026 we compared Finder 27.2 (1865.1.20) with the [Store release of RustyFiles 1.3.0](../../../../../../mods/rustyfiles/source.json) on the same M4 Max running macOS 27.2 (26B123). We checked the disk image against the manifest and verified the signature and notarization. We launched the Mac app with the Store’s standard arguments and RF_NOFERRY, opening the test folder directly. No optional mods were enabled.

## Two commands on the same selection

Each trial started in a fresh folder with four synthetic JPEGs named IMG_001.jpg through IMG_004.jpg (9,344, 8,740, 10,064 and 9,409 bytes). We selected the middle two rows through macOS Accessibility and verified both selections. We opened the context menu by right-clicking the second image and checked which command was under the pointer. The timer began when the mouse button was released on that command.

- **New Folder with Selection** ended when the original folder contained three entries and the new subfolder contained both selected images with the original names and bytes. We kept the default folder name.
- **Compress** in Finder and **Compress to ZIP** in RustyFiles ended when a fifth entry appeared with the ZIP end record. We checked every archive entry and CRC afterwards. Both archives contained exactly the two selected JPEGs at the root. Finder also wrote two AppleDouble metadata files under `__MACOSX`. Its archive was 2,766 bytes versus 2,107 bytes for RustyFiles.

We requested a 1.5 ms pause between filesystem checks. We verified all four original image hashes before each command and checked the expected paths and file bytes afterwards, ignoring .DS_Store. We excluded one warmup per app and task. Finder went first for ZIPs in rounds 1 and 3 and for folders in rounds 2 and 4. Task order also alternated. No measured trial failed. Pageout and swap counters stayed unchanged.

| Command in milliseconds |       1 |       2 |       3 |       4 |
| ----------------------- | ------: | ------: | ------: | ------: |
| Finder folder           | 381.976 | 388.468 | 379.913 | 387.687 |
| Finder ZIP              | 382.019 | 359.812 | 383.767 | 365.635 |
| RustyFiles folder       | 354.914 | 355.112 | 353.817 | 356.756 |
| RustyFiles ZIP          | 351.315 | 357.403 | 357.637 | 354.602 |

These short times include menu dismissal. They exclude startup, selecting the files, locating the command and waiting for the refreshed window. The two archives carry different metadata. The results say little about large files or compression throughput.

# Earlier check · Copying a project folder

The screenshots and the copy exercise below are separate from the two timed tasks.

December 19, 2026 · Apple M2 Pro · macOS 26.5.2 (25F84) · RustyFiles 1.3.1 portable, then Finder 26.4. Background load was uncontrolled.

## Results

In each of three rounds per app we created a folder, renamed it, added 16 deterministic files of 65,536 bytes each, then duplicated it. All 96 copies were distinct files whose contents matched the originals. Finder metadata was excluded. The trial checked bytes and names only. It says nothing about permissions, tags, aliases or free space after copying.

In round N, a search for ProbeN-07 within the test directory returned the original and its duplicate. The Finder script checked the two paths using a recursive name filter. RustyFiles results were inspected in its search window. We did not test Spotlight across the Mac.

## Check the recorded files

Each line of pairs.txt contains app, round, filename, size in bytes, original SHA-256 and copy SHA-256. Run this Python 3 snippet from the proof directory to rebuild every expected digest without installing either app.

```python
from hashlib import shake_256, sha256
seen = set()
for line in open("pairs.txt"):
    app, trial, name, size, source, copy = line.split()
    n = int(name[-6:-4])
    assert name == f"Probe{trial}-{n:02d}.bin"
    expected = shake_256(f"{trial}-{n}".encode()).digest(65536)
    assert int(size) == len(expected)
    assert source == copy == sha256(expected).hexdigest()
    seen.add((app, int(trial), n))
assert seen == {(a, i, n) for a in ("RustyFiles", "Finder")
                for i in range(1, 4) for n in range(16)}
```

## Repeat the workflow

Use a disposable, authorized Mac test environment with Python 3, Swift, Accessibility, Screen Recording and Finder automation available. Start in a fresh private working directory with no personal files. Create an evidence subdirectory and copy just the scripts into it, stripping their final .txt extensions. Keep the archived data separate.

1. Run `bash evidence/release.sh` to fetch and verify the pinned portable archive. Check `codesign --verify --deep --strict portable/rustyfiles.app`. The tested build used Developer ID team 866R66G7BU. See release.json for its provenance.
2. Run `swiftc evidence/win.swift -o win`, then `bash evidence/launch.sh & echo $! > pid`. The launcher confines RustyFiles writes to the temporary profile and denies network access. Use `./win "$(cat pid)"` to identify the test window. Verify the PID and window belong to the isolated RustyFiles instance before sending keys.
3. With that instance focused, run `python3 -B evidence/rust.py WINDOW_NUMBER` using the numeric window ID. Inspect the search captures for the matching filenames in both folders. Quit that test instance.
4. Run `python3 -B evidence/finder.py` and then `python3 -B evidence/verify.py > pairs.txt`. Compare the output to the archived pairs.txt. The Finder script opens and closes its own test windows.

## Why there is no speed chart

The observations in raw.jsonl are milliseconds. RustyFiles used targeted keyboard events and filesystem polling with a requested 1 ms sleep. Duplication ended once all 16 files had full size. Byte verification followed. The RustyFiles search measurement includes a deliberate one-second wait and screenshot capture. Finder measured synchronous AppleScript calls including Apple event overhead. The endpoints differ and neither establishes durable storage or display latency.

## What Compare folders checks

On December 20, 2026, we checked the Swift comparison code behind the optional [Compare folders mod](../../../../../../mods/rustyfiles/README.md#compare-folders) on an Apple M4. We used synthetic files in two temporary folders. This was a separate check from the portable app trial above. We did not test the menu or time these comparisons.

- **Linked photos.** Each folder contained a symbolic link named `linked.bin` pointing to `../actual.bin`. The two parent folders held different files at that relative path. The comparison reported a match. When we changed one link to `../different.bin` and made the target contents identical, it reported a difference. Compare the original files separately.
- **Hidden files.** Changing only `.DS_Store` left the folders matching. Changing a hidden file named `.delivery-manifest` produced a difference.
- **Incomplete checks.** Two files of 1,048,577 bytes differed only in the last byte. We reduced the combined read limit to 2,097,153 bytes, one byte short of the total. The comparison reported one unchecked file and no differences. Raising that limit by one byte let it detect the change. The normal combined read limit is 8 GiB.
