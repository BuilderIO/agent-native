export const drawings = [
  "bug-triage.excalidraw",
  "bug-triage.tldr",
  "bug-triage-palette.excalidraw",
  "bug-triage-palette.tldr",
] as const;
export const palettes = [
  ["#D0EBFF", "#E5DBFF", "#C3FAE8"],
  ["#A5D8FF", "#EEBEFA", "#B2F2BB"],
] as const;

// Original exercises for the English edition of each comparison.
const monoClip = {
  image: "/store-preview/samples/tide-waveform.svg",
  width: 560,
  height: 300,
  alt: "Eight seconds of mono audio at 48 kHz. The same waveform repeats once per second.",
  samples: [["Download the eight-second clip (WAV)", "tide.wav"]],
} as const;

const square = {
  width: 560,
  height: 264,
  caption: // i18n-ignore: English editorial exercise
    "This silent practice clip is separate from the footage in our export test.",
} as const;
const video = ["Download the clip (MP4)", "mint-square.mp4"] as const;
const captions = {
  ...square,
  image: "/store-preview/samples/mint-captions.svg",
  alt: "The square moves to the right. The first caption runs from 0.5 to 1.75 seconds and the second from 2.5 to 3.75 seconds.",
  samples: [video, ["Download the subtitles (SRT)", "mint-square.srt"]],
} as const;

const trials = [
  {
    slug: "notion",
    heading: "Did two projects turn into one?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/project-hours.svg",
    width: 560,
    height: 312,
    alt: "Write copy and Check fonts belong to project 007 and total five hours. Proof, revise belongs to project 7 and takes two hours.",
    instructions:
      "In AppFlowy, choose Import → CSV in the sidebar and open the first file. Look for three tasks, including “Proof, revise” in one cell. Check whether the grid shows two project IDs or turns 007 into 7.",
    check:
      "Import the second file into a separate grid. Filter by ID-007 to find two tasks totaling five hours. ID-7 has one task taking two hours. Both files total seven hours, so the grand total alone can hide a lost ID.",
    samples: [
      ["Download the project hours (CSV)", "project-hours.csv"],
      [
        "Download the copy with ID prefixes (CSV)",
        "project-hours-prefixed.csv",
      ],
    ],
  },
  {
    slug: "autocad",
    heading: "Why do five circles mean four holes?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/five-circles.svg",
    width: 560,
    height: 328,
    alt: "Four circles near the corners of a rectangular plate are on the DRILL layer. The center circle is on MARK. All five have a diameter of 8 drawing units.",
    instructions:
      "Open the DXF in CADCraft with the optional Group circles mod enabled. Clear the selection and choose Tools → Group circles. Expand diameter 8. Four circles belong to DRILL. The fifth, at (60, 30), is a reference mark on MARK.",
    check:
      "Try the optional Total paths mod with nothing selected. The full drawing measures 485.664 units. Add just OUTLINE and DRILL to get 460.531. Hiding MARK still leaves its circle in the total.",
    samples: [["Download the practice plate (DXF)", "five-circles.dxf"]],
  },
  {
    slug: "omnigraffle",
    heading: "Which route reaches Publish?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/publication.svg",
    width: 383,
    height: 132,
    alt: "Draft reaches Publish through Editor in two steps or through Art and Proof in three. Proof can also send work back to Art.",
    instructions:
      "Paste the DOT text into Graphviz Online. With the optional Shortest route mod enabled, right-click Draft, choose Shortest route and click Publish. The two arrows through Editor should light up.",
    check:
      "Press Escape. Delete the line containing Editor -> Publish and try again. The shortest route now goes through Art and Proof. Reverse the start and finish to see why the direction of each arrow matters.",
    samples: [
      ["Download the diagram source (DOT text)", "publication.dot.txt"],
      ["Download the diagram (SVG)", "publication.svg"],
    ],
  },
  {
    slug: "apple-notes",
    heading: "Can you find a recipe by an ingredient in a photo?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/citrus-card.png",
    width: 560,
    height: 324,
    alt: "Citrus salad for two. Thinly slice one bulb of fennel and toss with two sliced oranges, one tablespoon of olive oil and a pinch of salt.",
    instructions:
      "In Memos, attach the card to a new memo and type only “Citrus salad #dinner”. Save it and search for “fennel”. The word is on the card, so you can read it, but Memos searches the memo text.",
    check:
      "Add “fennel” to the memo, save and search again. This time the recipe should appear. Open it and check that you can still see the card before moving more recipes.",
    samples: [["Download the recipe card (PNG)", "citrus-card.png"]],
  },
  {
    slug: "superhuman",
    heading: "Why do four tabs show only three conversations?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/inbox-tabs.svg",
    width: 560,
    height: 300,
    alt: "The invoice appears in Clients and Billing. The proof request appears in Important and the newsletter in Other.",
    instructions:
      "In the worksheet, Clients is a pinned label and Billing is a saved search for subject:invoice. Find the conversation that matches both. Count it once in All.",
    check:
      "If you archive the invoice conversation, Clients and Billing both empty. The proof request and newsletter stay in All.",
    samples: [["Download the tab worksheet (CSV)", "inbox-tabs.csv"]],
  },
  {
    ...captions,
    slug: "loom",
    heading: "Do both captions still line up?", // i18n-ignore: English editorial exercise
    caption: // i18n-ignore: English editorial exercise
      "This four-second clip is silent. The words come from the subtitle file.",
    instructions:
      "Open the practice clip in Clips. In the Transcript panel, choose Add transcript file and select the SRT. Check that “Choose mint” disappears at 1.75 seconds and “Follow the square” starts at 2.5 seconds.",
    check:
      "In a copy of the SRT, change the first end time to 00:00:03,000. Try it on the practice clip. The first caption now ends at 2.5 seconds, just as the second begins.",
  },
  {
    slug: "google-calendar",
    heading: "Which meeting time still works?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/meeting-times.svg",
    width: 560,
    height: 326,
    alt: "A meeting blocks 9:30 am in Los Angeles. Buffers rule out 9 and 10 am. Only 10:30 am, or 5:30 pm in London, remains.",
    instructions:
      "Find a half hour on March 15, 2027. One host works from 9 am to noon in Los Angeles and the other from 4 to 6 pm in London. Start on the hour or half hour.",
    check:
      "Block 4:30 to 5 pm in London and allow ten minutes on either side. Of the four original starts, only 10:30 am in Los Angeles (5:30 pm in London) still works.",
    samples: [["Download the meeting times (CSV)", "meeting-times.csv"]],
  },
  {
    slug: "pitch",
    heading: "Can a teammate change just the title?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/openslide-boxes.svg",
    width: 560,
    height: 300,
    alt: "Slide 2 with West harbor selected. B02 and Blue beacon are unchanged.",
    instructions:
      "Open our Open Slide export in the presentation app your teammate uses. On slide 2, change “East harbor” to “West harbor”. Save a copy and reopen it.",
    check:
      "Look for “West harbor” between “B02” and “Blue beacon”. You should still be able to select each text box separately. If your own deck comes through as one picture per slide, choose “Export as PPTX” in Open Slide.",
    samples: [["Download the three-slide deck (PPTX)", "openslide-text.pptx"]],
  },
  {
    ...captions,
    slug: "capcut",
    heading: "Will the words stay on the video?", // i18n-ignore: English editorial exercise
    instructions:
      "Import the clip and the SRT into FilmCraft. Change “Choose mint” to “Watch the square” and burn the captions into the video when you export.",
    check:
      "Open the movie in another player with subtitles turned off. At one second you should see the new words. At two seconds there should be no text. At three seconds you should see “Follow the square”.",
  },
  {
    ...captions,
    slug: "premiere-pro",
    heading: "Did the subtitles shift by a frame?", // i18n-ignore: English editorial exercise
    instructions:
      "Create a 24 fps sequence starting at zero. Add the video and import its SRT file. Step through the start and end of each caption, counting the first video frame as zero.",
    check:
      "Look for “Choose mint” on frames 12–41 and “Follow the square” on frames 60–89. Frames 42 and 90 should be clear. Each caption lasts 30 frames. If either shifts, check the sequence frame rate and where the clip starts.",
  },
  {
    ...captions,
    slug: "final-cut-pro",
    caption: // i18n-ignore: English editorial exercise
      "The diagram shows the original captions before your edit. This silent clip is separate from the footage in our export test.",
    heading: "Can the next editor change a caption?", // i18n-ignore: English editorial exercise
    instructions:
      "Put the movie at the start of a 24 fps sequence in FilmCraft. Import the SRT, double-click the second caption and change “Follow the square” to “Look right” in Text → Captions. Click outside the field, then choose File → Export → Captions… and save the track as SRT.",
    check:
      "Check that “Look right” still starts at 2.5 seconds in the SRT. Put the original movie at the start of a new 24 fps Final Cut project. Choose File → Import → Closed Captions, select the revised SRT and set Insertion Time to Relative to Timeline. At one second, check for “Choose mint”. At three seconds, double-click “Look right” to confirm you can edit it.",
  },
  {
    ...square,
    slug: "after-effects",
    heading: "Can a label follow the square?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/mint-motion.svg",
    alt: "The square passes from left to right at a steady height on frames 24, 48 and 72.",
    samples: [video],
    instructions:
      "Import the clip into a 640 × 360 composition at 24 fps. In EffectCraft, track the top left corner of the square and apply the motion to a text layer just above it.",
    check:
      "Pause at one, two and three seconds. The square moves 116 pixels to the right each second between those stops. If the label slips, check the track point. A corner gives the tracker more detail than a flat patch of color.",
  },
  {
    ...monoClip,
    slug: "ableton-live",
    heading: "Will the loop stay on the beat?", // i18n-ignore: English editorial exercise
    instructions:
      "Set openDAW to 120 BPM in 4/4. Place the repeating clip from our test at bar two. Choose Export → Mixdown, select Entire song and save a stereo WAV. Reopen it and loop from 2 to 10 seconds.",
    check:
      "To hear a misplaced beat, replace the clip with the cue track. Each bar starts with a higher note. Count one, two, three, then four notes before the loop returns to the low note on the next downbeat.",
    samples: [
      ["Download the repeating clip (WAV)", "tide.wav"],
      ["Download the four-bar cues (WAV)", "four-bar-cues.wav"],
    ],
  },
  {
    ...monoClip,
    slug: "audition",
    heading: "Can you keep just one microphone?", // i18n-ignore: English editorial exercise
    instructions:
      "Import the stereo sample into SoundCraft. Select the track and choose Track → Split into Mono. Select only the .L clip. Press ⌘⇧K for Export Clips as Files and click OK. Reopen the file. You should hear one low note followed by silence. Two high notes would mean the right channel came through too.",
    check:
      "Check for one channel, two seconds and a peak near −12 dBFS. For a separate level check, center the eight-second mono clip in SoundCraft and export a stereo mix without normalization. A 3 dB drop from the original −7.9 dBFS puts each side near −10.9 dBFS.",
    caption: // i18n-ignore: English editorial exercise
      "The waveform shows the eight-second mono clip. A 3 dB drop on each side doesn’t mean the stereo mix sounds 3 dB quieter.",
    samples: [
      ["Download the stereo sample (WAV)", "split-mics.wav"],
      ["Download the mono clip (WAV)", "tide.wav"],
    ],
  },
  {
    slug: "acrobat",
    heading: "What does a correction change on a scan?", // i18n-ignore: English editorial exercise
    samples: [
      ["Download the scanned invoice (PDF)", "invoice-scan.pdf"],
      ["Download the matching pages (PDF)", "invoice-pair.pdf"],
    ],
    image: "/store-preview/samples/duplicate-invoices.webp",
    width: 476,
    height: 624,
    alt: "Harbor Press invoice HP-0462 for $1,405",
    instructions:
      "Open the scanned invoice. HP-0462 is part of the image. In PdfCraft, choose Scan & OCR → Correct recognized text. Set Output to Searchable Image (Exact) and click Run OCR. Correct the number if needed and click Accept. Save a copy, reopen it and search for HP-0462. The total should still read $1,405.00.",
    check:
      "Now open the matching pages. Both show HP-0462, but we put a typo in the hidden text on page 1. Search for HP-0467, then HP-0462. Keep page 2 for its correct searchable number.",
  },
  {
    slug: "photoshop",
    heading: "Download the layered poster", // i18n-ignore: English editorial exercise
    samples: [["Download Riviera (PSD, 3.1 MB)", "riviera.psd"]],
    image: "/store-preview/samples/riviera-layers.webp",
    width: 1140,
    height: 970,
    alt: "Riviera’s five layers with Spring / Sun between Coast and Sky",
    instructions:
      "The sun in this poster sits on its own layer. You can move it closer to the horizon without shifting the coastline or repainting the sky.",
    check:
      "The title is on a separate layer too, but its letters are pixels. You can move the word “Riviera” as a whole. Changing the name means replacing the lettering.",
  },
  {
    slug: "illustrator",
    heading: "Will the next designer be able to edit the logo?", // i18n-ignore: English editorial exercise
    samples: [
      ["Download the sailboat (SVG, under 1 KB)", "regatta.svg"],
      [
        "Download the 12-shape drawing and both exports (ZIP)",
        "svg-comparison.zip",
      ],
    ],
    image: "/store-preview/samples/regatta.svg",
    width: 560,
    height: 420,
    alt: "Regatta badge with a teal sail and an orange sail above a navy hull",
    instructions:
      "In the sailboat SVG, the sails form a group, the hull is separate and the club name is editable text. That makes it easy to move the sails together or rename the club.",
    check:
      "If you’re sending an editable logo, reopen the saved SVG in the recipient’s editor. Can you still select the sails together and type a new name? The font can also change between devices. In the ZIP, select a blue rectangle in each file and see whether you can still change its corner radius.",
  },
  {
    slug: "substance-3d-painter",
    heading: "Did the brush change the surface?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/tile-maps.svg",
    width: 560,
    height: 350,
    alt: "Distinct colors in our exported maps. Base color had 44, roughness 52, normal two and metallic and height one each. Only height was 16-bit.",
    instructions:
      "In TextureCraft for Mac, choose File → New Project and select the tile as the 3D mesh. Paint a stripe and export the texture maps. Open the base color and height images side by side.",
    check:
      "If you want a raised stripe, look for it in the height map. Our 16-bit height image held only one value, so it couldn’t give the stripe any relief.",
    samples: [["Download the UV tile (OBJ)", "tile.obj"]],
  },
  {
    slug: "sibelius",
    heading: "Did the melody survive the export?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/tide.svg",
    width: 560,
    height: 408,
    alt: "First bar of Tide Study. C, E, G and A rise to D, F sharp, A and B.",
    instructions:
      "Open Tide Study in MuseScore Studio. Select all eight bars and choose Tools → Transpose. Under Transpose chromatically, choose By interval, Up and Major second. Check Transpose key signatures and click OK.",
    check:
      "Export MusicXML, reopen the copy and compare it with the D major reference. Look for two sharps in the key signature, D, F♯, A, B in the first bar and a final D. All 32 notes should be a whole step higher.",
    samples: [
      ["Download Tide Study (MusicXML)", "tide.musicxml"],
      ["Download the D major reference (MusicXML)", "tide-in-d.musicxml"],
    ],
  },
  {
    slug: "figma",
    image: "/store-preview/samples/fieldwork.webp",
    width: 1800,
    height: 1072,
    heading: "What changes when you export a PDF?", // i18n-ignore: English editorial exercise
    instructions:
      "Both editors can turn frames into a multipage PDF. Keep the design file if someone needs to edit the frames. A PDF is for sharing the finished pages.",
    check:
      "We used FigCraft’s PDF page order mod to move the cover and omit a draft. All five pages matched the originals visually, right down to the printed page numbers. Those still need updating by hand.",
    alt: "FigCraft’s PDF page order dialog with Cover above Brand story and Exploration unchecked",
    // i18n-ignore: English editorial exercise
    caption: // i18n-ignore: English editorial edition only.
      "PDF page order works with visible top-level frames on one page. The two PDFs below show the original and the client version.",
    samples: [
      ["Original PDF", "fieldwork-original.pdf"],
      ["Client PDF", "fieldwork-ordered.pdf"],
      ["FigCraft file", "fieldwork.figcraft"],
    ] as const,
  },
  {
    slug: "lightroom",
    heading: "Which shot would you keep?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/lightcraft-compare.png",
    width: 1440,
    height: 960,
    alt: "LightCraft shows the upright bootprint on the left and the angled shot on the right. The angled shot has five stars and a pick flag.",
    instructions:
      "Download both JPEGs and import them into LightCraft. Select the pair, open Compare and zoom in on the tread. Both views move together. Which angle makes the ridges easier to see?",
    check:
      "Flagging your favorite leaves both photos selected. To export just your pick, click its thumbnail first.",
    // i18n-ignore: English editorial exercise
    caption: // i18n-ignore: English editorial edition only.
      "Buzz Aldrin photographed the same bootprint from two angles during Apollo 11. Photos courtesy of NASA.",
    samples: [
      ["Upright shot (JPEG)", "AS11-40-5877.jpg"],
      ["Angled shot (JPEG)", "AS11-40-5878.jpg"],
    ] as const,
  },
  {
    slug: "word",
    heading: "Can the reviewer undo a change to the order?", // i18n-ignore: English editorial exercise
    image: "/store-preview/samples/review.webp",
    width: 780,
    height: 568,
    alt: "Print order with two rows for Postcards and Flyers",
    instructions:
      "Suppose the customer wants posters instead of flyers. A revised table can look right even if Word no longer lets the reviewer reject the change.",
    check:
      "Turn on Track Changes in WordCraft, delete the Flyers row and add a Posters row. Save a DOCX copy and open it in Word with All Markup visible. Rejecting both edits should restore the original order for postcards and flyers.",
    samples: [["Download the print order (DOCX)", "review.docx"]],
  },
] as const;
export function comparisonTrial(slug: string) {
  const trial = trials.find((trial) => trial.slug === slug);
  return trial ? { caption: undefined, ...trial } : undefined;
}
