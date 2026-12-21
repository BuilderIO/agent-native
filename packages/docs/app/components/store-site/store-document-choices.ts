// i18n-ignore: English editorial comparison.
export const documentChoices = {
  word: {
    title: "WordCraft vs Microsoft Word", // i18n-ignore: English editorial edition only.
    lead: "WordCraft is a free, open-source alternative to Microsoft Word for writing reports and sending them as PDFs. If three people need to edit one live document, or a client needs every tracked change back in Word, keep that file in Word.",
    prompt:
      "Before I send a draft, list unresolved comments and jump to each one when I click it.",
    columns: ["WordCraft", "Microsoft Word"],
    rows: [
      [
        "Drafting a report",
        "Open a DOCX, use styles and references, then **export a PDF**. You can also open and save Markdown.",
        "**Use desktop Word for the final layout** if the recipient will open and print the DOCX in Word. Check page breaks with the same fonts installed.",
      ],
      [
        "Reviewing separate copies",
        "Track edits, respond to comments and compare two versions. **Check changes inside tables** before passing the file on.",
        "**Review → Compare → Combine** brings a reviewer’s revisions into a new document. Repeat with the next copy to consolidate feedback.",
      ],
      [
        "Writing together",
        "Share a file and take turns editing. WordCraft 0.21.0 has **no live coauthoring**.",
        "Save to OneDrive or SharePoint and invite everyone to the same document. **Authors can edit together** in the browser or desktop app.",
      ],
      [
        "Automated templates",
        "WordCraft **preserves VBA macros without running them** when you save a DOCM file. Its own macro recorder automates WordCraft commands.",
        "**Desktop Word runs VBA** to populate fields or generate a report. Word for the web can open the file but can’t run the macro.",
      ],
    ],
    voices: [
      {
        label: "A DOCX test you can repeat", // i18n-ignore: English editorial edition only.
        body: "In a November 2026 test, arthrod saved one complex document through WordCraft. The embedded workbook survived, but some tracked table edits disappeared. That result covers one test file. Try inserting and deleting a row with tracking on, then reopen a copy in Word and check that you can reject both edits.",
        url: "https://github.com/storytold/wordcraft/issues/5163",
      },
    ],
    sources: [
      {
        label: "WordCraft 0.21.0 formats and review tools", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/wordcraft/blob/261c6192c03d90fe6de6ca2ccd4beae37f865159/README.md",
      },
      {
        label: "WordCraft’s list of compatibility gaps", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/wordcraft/blob/261c6192c03d90fe6de6ca2ccd4beae37f865159/docs/gaps.md",
      },
      {
        label: "Microsoft’s guide to combining revisions", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/word/combine-document-revisions",
      },
      {
        label: "Microsoft’s comparison of web and desktop Word", // i18n-ignore: English editorial edition only.
        url: "https://support.microsoft.com/en-us/word/differences-between-using-a-document-in-the-browser-and-in-word",
      },
    ],
  },
  acrobat: {
    title: "PdfCraft vs Adobe Acrobat Pro", // i18n-ignore: English editorial edition only.
    lead: "For a free way to search scanned invoices, try PdfCraft’s open-source OCR tools. If you need to change the address printed on a scanned letter, Acrobat Pro can turn the scan into editable text. The difference is what happens to the page image.",
    prompt: "Show me which pages have no searchable text before I run OCR.",
    columns: ["PdfCraft", "Adobe Acrobat Pro"],
    rows: [
      [
        "Assembling a packet",
        "In Organize pages, **insert pages from another PDF**, move them into order and rotate sideways scans. Undo a misplaced page before saving.",
        "Combine files can **add bookmarks for each source file**. Choose a PDF Portfolio if you want the files to stay separate inside one package.",
      ],
      [
        "Working with scans",
        "Use **Searchable Image (Exact)** to search a scan while keeping its appearance. Check names and numbers yourself. The built-in engine can miss accents and doesn’t flag uncertain words.",
        "Open a scan in Edit. Acrobat recognizes the words so you can **edit the text on the page**. Check names and numbers against the original.",
      ],
      [
        "Removing private details",
        "PdfCraft includes redaction and sanitizing tools. On a scan, **check both the image and searchable text** to make sure the detail is gone.",
        "Mark text or images for redaction, then **apply and save a separate copy**. Use sanitization to remove hidden information such as metadata.",
      ],
      [
        "Signing with a certificate",
        "Basic digital signatures are supported. PdfCraft 0.23.2 **can’t use a timestamp server** or check online whether a certificate was revoked.",
        "**Configure a trusted timestamp server** if the recipient needs independent evidence of when you signed. Without one, Acrobat can use the computer’s clock.",
      ],
    ],
    voices: [
      {
        label: "Why correcting a scan can mean two different things", // i18n-ignore: English editorial edition only.
        body: "A PdfCraft community member asked for an editable copy of the printed page. The project’s response explains the distinction. Fixing a misread digit in OCR Verify helps a search find the invoice, but the digit you see on the original scan stays the same.",
        url: "https://github.com/storytold/pdfcraft/issues/3954",
      },
    ],
    sources: [
      {
        label: "PdfCraft 0.23.2 tools and limitations", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md",
      },
      {
        label: "What each OCR output saves", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_verify/screen.rs#L212-L216",
      },
      {
        label: "PdfCraft’s OCR and signature limitations", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md",
      },
      {
        label: "Adobe’s guide to editing scans", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/acrobat/desktop/create-documents/scan-documents-to-pdfs/edit-scans.html",
      },
      {
        label: "Combining files in Acrobat", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/acrobat/desktop/edit-documents/combine-files/combine-files.html",
      },
      {
        label: "Redacting and sanitizing in Acrobat Pro", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
      },
      {
        label: "Configuring trusted timestamps in Acrobat", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/acrobat/desktop/e-sign-documents/fill-sign-documents/add-time-stamps.html",
      },
    ],
  },
} as const;
