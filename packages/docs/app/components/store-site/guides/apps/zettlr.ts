import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const zettlr: AppGuide = {
  id: "zettlr",
  name: "Zettlr",
  path: "/apps/reviews/zettlr/",
  title:
    "Zettlr review: is it a good free Typora alternative for long writing in 2027?",
  description:
    "Zettlr is a free, open-source writing app for papers, theses and books. See how it handles citations, chapters and linked notes, what to check before you export, and why Typora is still the calmer place for single pages.",
  intro:
    "Zettlr turns Markdown into finished text as you type, like Typora, then adds what a long piece of work needs: citations, chapters, linked notes and Word files.",
  verdict: {
    intro:
      "Zettlr suits theses, papers and books, and it’s free. **It keeps your sources, chapters and notes in one place, but turn on autosave before you start.** If you link notes to each other, read each export before you send it, because Zettlr left those names out of ours.",
    good: [
      "**Citing a source takes a few letters.** Type @ and part of a name, pick the book, and Zettlr builds the list of references. It reads a file saved from Zotero. Typora has no Zotero link of its own.",
      "**Separate chapters become one document.** We put four in a project, and they came out in the right order as one PDF and one web page.",
      "**It left our files alone.** On Linux we changed a heading in 20 files, and a small program we wrote found no other change in any of them. They stay ordinary Markdown, so you can still open them in Typora.",
    ],
    bad: [
      "**Autosave is off at first.** Twice on Linux we forced Zettlr to quit with a new sentence unsaved, and both times the sentence was gone. Turn autosave on before you write anything.",
      "**Linked names can vanish from your finished document.** When we exported a chapter, links written as [[note name]] left gaps in the text. Zettlr’s settings have a choice called “Unlink internal links”, which we haven’t tried. Read the finished document before you send it.",
      "**There’s a lot to learn.** One person who wrote a thesis in Zettlr found the learning curve steep. A PDF laid out like a printed paper usually needs LaTeX, another free program.",
    ],
  },
  edition: "Tested December 2026 · Zettlr 4.11.1 · On a Mac and on Linux",
  choice: "The free app for papers, theses and books",
  reason:
    "Zettlr suits students, researchers and anyone writing something long. **It keeps your notes, sources and chapters in one place, and it’s free.**",
  window: {
    src: "/store-preview/guides/typora/intro-zettlr.webp",
    width: 1920,
    height: 1200,
    alt: "Zettlr with a chapter about Hokusai open, its files on the left and its headings on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/typora/search-zettlr.webp",
      alt: "Zettlr with a search for the word mountain, showing six matches in four chapters",
      caption: "Zettlr, one search across four chapters.",
    },
    {
      src: "/store-preview/guides/zettlr/stations-zettlr.webp",
      alt: "Zettlr with a chapter open, showing a table of water levels at five places",
      caption: "Zettlr on Linux, with a table in a chapter.",
    },
    {
      src: "/store-preview/guides/zettlr/transect-zettlr.webp",
      alt: "Zettlr with a drawing, a diagram and a ring that shows 46 of 50 words written",
      caption: "Zettlr on Linux, with a drawing, a diagram and a word target.",
    },
  ],
  originalLead: "/store-preview/guides/typora/plan-typora.webp",
  headline: "How does Zettlr feel next to Typora?",
  body: "The page itself is familiar. **Headings, pictures and tables look finished as you type, and the symbols come back only where your cursor is.** What’s around the page is different. Zettlr can show your files on one side, an outline on the other and a row of buttons on top. It has a distraction-free mode for when you want them gone. Typora leaves you nearly alone with your words from the start.",
  result:
    "Writing in Zettlr feels much like Typora. Finding your way around takes longer.",
  snag: "Zettlr asks more of you. There are panels to learn, autosave starts off, and you have to check what an export does to linked notes.",
  comparison: "Features",
  tradeoff:
    "Zettlr costs nothing, and it handles citations, whole books and linked notes. You give up some of Typora’s calm, and you’ll spend longer setting it up.",
  compatibility: {
    heading: "Can Zettlr open my Typora files?",
    body: "Yes. **Both use ordinary Markdown files, so you open your folder in Zettlr and carry on.** Typora can still open the same files. Before you switch, look over your pictures, formulas and diagrams. Typora’s guide resizes pictures with web code, an <img> tag. In our test Zettlr showed one of those as code, and its guide says such code doesn’t work in a Word document or a PDF. Rewrite them as ordinary Markdown pictures. Keep all pictures where they are beside your text. Your Typora theme stays behind. We haven’t opened a file made in Typora. On Linux we opened 20 public files, added two words to a heading in each and saved them. A small program we wrote then found no other change in any of them. How they looked is another matter. We compared pictures of 18 of them in both apps, and 16 looked different somewhere. Mostly Zettlr showed leftover bits of code, from stray symbols to whole blocks. In one file four tables stayed as plain text, and in another a diagram was missing or drawn over its neighbor. Zettlr can also import Word files, turning each one into a new Markdown file. Neither app syncs by itself, so keep your folder in Dropbox or iCloud if you use two computers.",
    evidence: {
      label: "Zettlr’s guide to workspaces",
      href: "https://docs.zettlr.com/en/first-time-users/workspaces.html",
    },
  },
  takeaway:
    "**Choose Zettlr if you’re writing a thesis, a paper or a book, or you keep notes that refer to each other.** Stay with Typora if you mostly write single pages and want as little on the screen as possible.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "citations-in-zettlr",
      heading: "Does Zettlr work with Zotero?",
      body: "Yes, and it’s a big reason people pick it. **Save your Zotero library to a file once, and Zettlr suggests sources as you type.** It lists everything you’ve cited beside your page, and adds the finished list when you export. A free Zotero add-on, Better BibTeX, can keep that file up to date if you choose “Keep updated” when you save it. We didn’t test Zotero itself. We made a file of three books and used that on Linux. Typing @ and part of a name brought up the book, and the Tab key added it. While you write, citations always look the same. The style your school or journal wants is applied when you export, and ours came out right in a PDF and a web page. Typora has no Zotero link of its own. People have made add-ons for that, which we haven’t tried.",
      images: [
        {
          label: "Zettlr on Linux, two books cited in a chapter",
          src: "/store-preview/guides/zettlr/citations-zettlr.webp",
          alt: "Zettlr with a chapter that cites two books, and the two books listed under References beside it",
        },
      ],
      credit: [
        {
          text: "How citations work",
          href: "https://docs.zettlr.com/en/editor/citations.html",
        },
        {
          text: "Setting up Zotero",
          href: "https://docs.zettlr.com/en/guides/reference-manager-integration.html",
        },
      ],
    },
    {
      kind: "images",
      id: "chapters-in-zettlr",
      heading: "Can Zettlr turn chapters into one document?",
      body: "Yes. **Turn a folder into a project, choose the files and their order, and Zettlr exports them as one document.** Our four chapters came out in the right order as a PDF and as a web page, and the PDF had a clickable outline. We made that PDF on Linux with LaTeX installed. You can keep notes and drafts in the same folder and leave them out. If you add or rename a chapter later, you have to update the list yourself. Typora’s export guide covers one file at a time.",
      images: [
        {
          label:
            "Zettlr, choosing the parts of a paper, from its documentation",
          src: "/store-preview/guides/zettlr/project-zettlr.webp",
          alt: "Zettlr’s project settings, with seven parts of a paper in order and other files left out",
        },
      ],
      credit: [
        {
          text: "Picture from Zettlr’s documentation, GPL-3.0",
          href: "https://docs.zettlr.com/en/file-manager/projects.html",
        },
      ],
    },
    {
      kind: "images",
      id: "notes-in-zettlr",
      heading: "Can I link and search my notes in Zettlr?",
      body: "Yes. **One search covers a whole folder and shows the words around each match.** Typora searches a folder too. Zettlr adds tags, a list of related notes and links written as [[note name]]. Its guide also describes a map of how notes connect, in the window called More statistics. Check those links when you export, though. With its first settings, Zettlr left the linked names out of the finished document, so our sentence about two linked notes had two gaps in it. The import and export settings have a choice called “Unlink internal links”. Its name suggests it keeps the words, but we haven’t exported with it. Zettlr can also open the folder you use with Obsidian, and some people use both apps on it. Close a file in Zettlr before you change it anywhere else. When we changed an open file in another program on Linux, its tab showed the new title but the page kept the old text until we opened it again. One person says Zettlr is “always crashing” when that happens.",
      images: [
        {
          label: "Zettlr, one search across four chapters",
          src: "/store-preview/guides/typora/search-zettlr.webp",
          alt: "Zettlr with a search for the word mountain, showing six matches in four chapters",
        },
        {
          label:
            "A PDF from Zettlr on Linux, with two linked names missing from a sentence",
          src: "/store-preview/guides/zettlr/gaps-zettlr.webp",
          alt: "A PDF made from four Zettlr chapters. One sentence has gaps where the names of linked notes should be",
        },
      ],
      credit: [
        {
          text: "Red Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36490",
        },
        {
          text: "Storm below Mount Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36492",
        },
        {
          text: "Related notes",
          href: "https://docs.zettlr.com/en/sidebar/related-files.html",
        },
        {
          text: "The map of links",
          href: "https://docs.zettlr.com/en/pkms/graph.html",
        },
        {
          text: "The setting for linked names",
          href: "https://github.com/Zettlr/Zettlr/blob/v4.11.1/source/win-preferences/schema/import-export.ts#L80-L89",
        },
        {
          text: "Using Zettlr with Obsidian",
          href: "https://docs.zettlr.com/en/getting-started/migrating-from-obsidian.html",
        },
        {
          text: "Crashes when a file changes",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
      ],
    },
    {
      kind: "images",
      id: "learning-zettlr",
      heading: "Is Zettlr hard to learn?",
      body: "Harder than Typora. This is where Zettlr struggles. **Someone who wrote a thesis in it found the learning curve steep, and spent a long time on the export settings.** They also say the curve flattens later. Saving your work as a web page, a Word document or a simple PDF needs nothing extra. For a PDF laid out like a printed paper, you usually install a free program called LaTeX. Turn on autosave in the settings before you start, because it’s off at first. Twice we forced Zettlr to quit with a new sentence unsaved, and both times the sentence was gone. People report crashes too. One Mac user reported nine crashes in versions 4.7 and 4.8, some within 15 minutes of opening Zettlr. The last two, in October 2026, came while writing in a chapter with about 300 pictures. The report is still open. Zettlr didn’t crash on its own while we used it on Linux.",
      images: [
        {
          label: "Zettlr, the export window among its panels",
          src: "/store-preview/guides/typora/export-zettlr.webp",
          alt: "Zettlr with its export window open over a chapter, between the list of files and the outline",
        },
      ],
      credit: [
        {
          text: "Red Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36490",
        },
        {
          text: "Storm below Mount Fuji by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/36492",
        },
        {
          text: "The steep learning curve",
          href: "https://bsky.app/profile/rs-j.eurosky.social/post/3n3h6jnrwxs2l",
        },
        {
          text: "Setting up LaTeX",
          href: "https://docs.zettlr.com/en/getting-started/installing-latex.html",
        },
        {
          text: "The report of nine crashes",
          href: "https://github.com/Zettlr/Zettlr/issues/6505",
        },
      ],
    },
  ],
  method: [
    [
      "We used Zettlr 4.11.1 in December 2026, on a Mac and on Linux (Debian 13). On the Mac we opened a guide in four chapters, searched it and looked at the export window.",
    ],
    [
      "On Linux we wrote four short chapters, edited a table, cited books from a small file we made, and linked notes. We also tried a footnote, a formula, a diagram, the outline, two looks and the daily word count. The rest of the feature table comes from each app’s guides or code. We exported all four together as a PDF and as a web page. We also saved one chapter as a Word file and opened it in AbiWord, not in Word. We read about the “Unlink internal links” setting in Zettlr’s code, and didn’t export with it. We also forced Zettlr to quit twice, and added two words to a heading in each of 20 public files to see whether anything else in them changed. We didn’t edit the tables in those files. Linux can behave differently from a Mac, above all when Zettlr quits or another program changes a file.",
    ],
    [
      "We didn’t connect Zotero itself or open a file made in Typora. We didn’t find the map of links that Zettlr’s guide describes. We couldn’t judge slides, because our test computer had limited internet access. Spelling suggestions worked, but we saw none for two sentences with wrong grammar. On the Mac, Typora 1.14.18 was open on an exhibition plan. We also opened 18 of the 20 public files there and compared pictures of them with Zettlr’s. Zettlr has no grade for Compatibility. We haven’t finished checking the saved files in Typora.",
    ],
    [
      "The chapters about the coast are made up. The exhibition is a sample. The prints are real works by Katsushika Hokusai, from ",
      {
        text: "The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
      ".",
    ],
  ],
  questions: [
    [
      "Is Zettlr free?",
      "Yes. It’s free and open source, with nothing held back. Typora costs $14.99 once, after a free 15-day trial.",
      "Zettlr on GitHub",
      "https://github.com/Zettlr/Zettlr",
    ],
    [
      "Is Zettlr still being updated?",
      "Yes, almost every month. Version 4.11.1 came out on December 11, 2026. It fixed a security hole, and so did 4.11.0, so keep Zettlr up to date. It no longer runs on macOS 12.",
      "Zettlr’s releases",
      "https://github.com/Zettlr/Zettlr/releases",
    ],
    [
      "Can Zettlr save a Word document?",
      "Yes, with nothing extra to install. It can turn Word files into Markdown too.",
      "Zettlr’s export guide",
      "https://docs.zettlr.com/en/first-time-users/exporting-files.html",
    ],
    [
      "Can Zettlr open my Obsidian notes?",
      "Yes, by opening the same folder. Pictures linked Obsidian’s own way won’t show until you rewrite those links the standard way. A setting in Obsidian does that for new ones. Obsidian’s add-ons don’t carry over.",
      "Moving from Obsidian",
      "https://docs.zettlr.com/en/getting-started/migrating-from-obsidian.html",
    ],
    [
      "Does Zettlr work on a phone or tablet?",
      "No. It’s for Mac, Windows and Linux. Your notes are ordinary files, so you can open them in another app on your phone if you sync the folder.",
      "Zettlr’s downloads",
      "https://www.zettlr.com/download",
    ],
  ],
  reports: [
    {
      name: "Zettlr",
      love: "**Several people praise Zettlr for academic writing**, and especially that it works with Zotero. Others came for a free, open app that keeps ordinary files, some of them from Obsidian.",
      miss: "**Two people left Zettlr for Obsidian, partly for its add-ons.** One person finds there’s too much on Zettlr’s screen, and another found it slow to learn. A couple say it crashed or didn’t run properly.",
      quotes: [
        {
          text: "I was using Typora, but now I use Zettlr. It's free for every desktop platform and open source.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38237220",
        },
        {
          text: "I used it exclusively for writing my Masters thesis and it won me over.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26724005",
        },
        {
          text: "I really like Zettlr, but I find it is always crashing when markdown changes behind the scenes and it has the document open.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47883809",
        },
        {
          text: "I was a heavy Zettlr user for a few years, but I've since switched to Obsidian and haven't looked back.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41327990",
        },
      ],
    },
  ],
  notes: {
    citations:
      "In Zettlr, you first save your Zotero library to a file. Typora has nothing built in. A free add-on called typora-plugin-zotero is designed to connect Typora to Zotero. It needs a separate plugin system and Better BibTeX, both set up by hand. We haven’t tried it.",
    "one-document":
      "In Zettlr, a folder can become one project. Typora’s export guide covers one file at a time.",
    "daily-count": "Typora counts the words in a document.",
    "export-word":
      "Typora needs a free helper called Pandoc. Zettlr has it built in.",
    slides:
      "Zettlr’s guide describes slides that open in a browser. Ours came out as one long page, on a computer with limited internet access. Typora needs Pandoc for this.",
    "format-in-place":
      "In both, the symbols come back while you edit that spot.",
    "export-pdf":
      "Zettlr makes a simple PDF on its own. One laid out like a printed paper needs another program, usually LaTeX.",
    themes: "Zettlr comes with five themes, each light and dark.",
    phone: "Both are for computers only.",
    "mac-check": "",
    footnotes: "",
  },
};
