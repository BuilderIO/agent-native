import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "DesignCraft exported our 112-page book as a PDF in about 2.5 seconds, against nearly 15 for InDesign. Opening the book took about 4 seconds in DesignCraft and 11 in InDesign.\n\nDesignCraft also finished first when replacing a word in 52 places. We timed IDML, the format both apps share, and haven’t timed native InDesign (.indd) files.";
const method =
  "We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026. The two Macs were within 5% of each other in our standard speed check. We used Adobe InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 in Google Chrome 159 with an empty profile. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Separate readers checked the pictures without seeing the times. The book is a 69.8 MB IDML file with its pictures inside, made from a 28-page booklet repeated four times. Opening runs from the first click on File > Open until the first page has finished appearing. Replacing runs from the first click on Edit > Find/Change until the app has reported 52 replacements, its window is closed and the page has stopped changing. Exporting runs from the first click on File > Export until the PDF of the book with the replaced word is completely written. Starting the apps wasn’t timed.";
const limits =
  "InDesign needs two extra clicks, and they count: OK after replacing (about 0.24 seconds) and Continue to Export in its Check Document window (about 0.9 seconds). Without them InDesign gets 38.1, still a D. The apps ran on two Macs, so we also tried both 5% faster and slower: InDesign gets 32.9 to 36.4, still a D, and DesignCraft stays an A. The letters also stay the same without any one round or any one job. Our clock ignores a picture change of up to 6 of 255 color levels. We set that before InDesign’s first round, when DesignCraft’s rounds were done but nobody had seen a time. With the older limit of 1 level InDesign gets 34.1, the same letters. We checked every PDF: 112 pages, all 52 replaced labels, texts, fonts and pictures. Pictures were compressed but not made smaller, and the PDF wasn’t tagged. Both apps had opened a 28-page file once before the clock started. We set aside two attempts per app, all through our own setup or clicks. InDesign: our setup failed twice before the first step of a round. DesignCraft: our operator stopped one, and in one our script’s click missed the “Case sensitive” box, so DesignCraft also replaced 12 lowercase words, as that setting tells it to. That attempt’s times weren’t opened or counted.";

export const indesignTrial: Trial = {
  platform: "mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-designcraft/README.md",
  images: [],
  runs: [
    {
      app: "Adobe InDesign",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [11635.7, 11296.9, 11390.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [1161.8, 1194.0, 1178.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [14602.1, 14650.3, 14591.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 112-page book",
          ms: [4239.3, 4142.6, 4209.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 52 places",
          ms: [605.9, 630.1, 624.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Export all 112 pages as one PDF",
          ms: [2502.1, 2488.7, 2472.8],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const indesignPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one 112-page book, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};

const scribusSummary =
  "On Linux, we opened the same 240-page illustrated book in IDML, a format both apps read. DesignCraft exported the PDF in about 1.9 seconds and Scribus took 13.9.\n\nDesignCraft opened the book in 6.3 seconds against 10.5 for Scribus. Replacing a word in 2,510 places in one story that flowed through linked frames took 4.2 seconds in DesignCraft and 8.9 in Scribus.";
const scribusMethod =
  "December 26, 2026 · We timed Scribus 1.6.1 (Ubuntu package) and DesignCraft 0.22.0 in Chrome for Testing 159.0.8154.112 with an empty profile and hardware WebGL on one Linux machine (Ubuntu 24.04, 16-core Intel Xeon, 62 GB of memory, NVIDIA L4 graphics card). Five alternating rounds, one app open at a time, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The book is a 37.5 MB self-made 240-page US Letter IDML file with 240 distinct embedded pictures and one linked text story (98,392 words, 2,510 uppercase occurrences of one word) using Source Sans 3. Opening runs from pressing Return in the Open window until the first page has finished appearing. Replacing runs from clicking Replace All or Change All until the replacement count appears and the page has stopped changing. Exporting runs from clicking Save or OK until the PDF file is completely written on disk. Starting the apps and filling dialogs weren’t timed.";
const scribusLimits =
  "DesignCraft’s live grade comes from our Mac test with InDesign. We ran DesignCraft again here on Linux only to compare it with Scribus. Scribus’s replace step took between 6.8 and 9.3 seconds across the five rounds. Leaving out any one round gives Scribus 34.2 to 34.8, always a D, and DesignCraft stays an A. Our clock ignores a picture change of up to 6 of 255 color levels and fewer than 30 changed pixels so a blinking text cursor does not keep the clock running. Counting single-pixel cursor blinks gives Scribus 26.0, still a D. In Scribus, Find/Replace enables Replace All only after one off-clock Search click that highlights the first match. We checked every end picture and every exported PDF before opening the times: 240 Letter pages, all 2,510 replacements, 98,392 words, 240 pictures, embedded Source Sans 3 fonts, images compressed without downsampling, and untagged. Both apps opened a 28-page warmup file once before each round. No rounds were set aside.";

export const scribusTrial: Trial = {
  platform: "linux",
  graded: true,
  summary: scribusSummary,
  method: scribusMethod + " " + scribusLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/indesign-scribus/README.md",
  images: [],
  runs: [
    {
      app: "DesignCraft",
      tasks: [
        {
          task: "Open a 240-page illustrated book",
          ms: [6467.9, 6206.9, 6242.1, 6434.7, 6252.1],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace a word in 2,510 places",
          ms: [4209.0, 4150.9, 4187.4, 4249.2, 4329.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export all 240 pages as one PDF",
          ms: [1853.1, 1840.4, 1853.5, 1887.1, 1841.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Scribus",
      tasks: [
        {
          task: "Open a 240-page illustrated book",
          ms: [10753.0, 10400.0, 10634.9, 10297.7, 10549.0],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace a word in 2,510 places",
          ms: [9265.7, 6836.5, 8871.2, 8635.9, 9098.0],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export all 240 pages as one PDF",
          ms: [13984.7, 13900.4, 13911.0, 13895.3, 13888.6],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
