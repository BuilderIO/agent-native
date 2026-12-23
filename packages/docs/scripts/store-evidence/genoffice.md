# GenOffice file checks

20 December 2026, Apple M2 Pro, macOS 26.5.2. We used the offline command line bundled with [GenOffice 0.14.1121 for Apple silicon](https://github.com/genspark-ai/genoffice/releases/tag/v0.14.1121). We checked each output with the CLI and an independent document reader. Each example covers one edit. We did not compare the desktop interface, page layout, speed or rendering in Microsoft Office.

| File | Edit                                    | What survived a save and reopen                                                                                                            |
| ---- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| XLSX | Change B2 from 3 to 7                   | D2 contained the formula B2 times C2 and its cached result was 28. The currency format, pear total of 10 and control value of 93 survived. |
| DOCX | Replace Pending in the status paragraph | The bold prefix, café text and table stayed intact. One empty paragraph appeared after the table. A second save added no more.             |
| PPTX | Rename the first slide                  | The new title was still bold at 28 points. The second title and both speaker notes survived. The title element ID changed.                 |

## Reproduce

In an empty folder, create input and output subdirectories. Use Python 3.12 with openpyxl 3.1.5, python-docx 1.2.0 and python-pptx 1.0.2 in an isolated environment. Generate the documents with this Python code.

```python
from openpyxl import Workbook
from openpyxl.styles import Font
from docx import Document
from pptx import Presentation
from pptx.util import Inches, Pt

w = Workbook()
s = w.active
s.title = 'Stock'
s.append(['Item', 'Qty', 'Price', 'Total'])
s.append(['Plum', 3, 4, '=B2*C2'])
s.append(['Pear', 2, 5, '=B3*C3'])
for c in s[1]:
    c.font = Font(bold=True)
s['D2'].number_format = '"$"0.00'
w.create_sheet('Control')['B2'] = 93
w.save('input/stock.xlsx')

d = Document()
d.add_heading('Orchard', level=1)
p = d.add_paragraph()
p.add_run('Status: ').bold = True
p.add_run('Pending')
d.add_paragraph('Keep café 46')
t = d.add_table(rows=1, cols=2)
t.cell(0, 0).text = 'Control'
t.cell(0, 1).text = 'Pending'
d.save('input/brief.docx')

p = Presentation()
for i in (1, 2):
    s = p.slides.add_slide(p.slide_layouts[6])
    for y, text in [(1, 'Plum plan'), (3, 'Keep '+str(i))]:
        box = s.shapes.add_textbox(Inches(1), Inches(y), Inches(7), Inches(1))
        box.text = text
        run = box.text_frame.paragraphs[0].runs[0]
        run.font.size = Pt(28 if y == 1 else 18)
        run.font.bold = y == 1
    s.notes_slide.notes_text_frame.text = 'Private synthetic note '+str(i)
p.save('input/plan.pptx')
```

Set CLI to the path of GenOffice.app/Contents/Resources/cli/genoffice. Check the first slide title ID before editing. Replace e_2 if the CLI assigns a different ID.

```sh
"$CLI" slides read input/plan.pptx --full --json
echo '[{"op":"set_cell","sheet":"Stock","address":"B2","value":7,"expectedValue":3}]' > sheet.json
echo '[{"op":"findReplace","target":{"blockIndexes":[1]},"find":"Pending","replace":"Approved"}]' > docs.json
echo '[{"op":"setText","target":{"slide":0,"el":"e_2"},"paragraphs":[{"runs":[{"text":"Pear plan"}]}]}]' > slides.json
"$CLI" sheet apply input/stock.xlsx --ops sheet.json --out output/stock.xlsx --json
"$CLI" docs apply input/brief.docx --ops docs.json --out output/brief.docx --json
"$CLI" slides apply input/plan.pptx --ops slides.json --out output/plan.pptx --json
"$CLI" sheet read output/stock.xlsx --sheet Stock --range A1:D3 --json
"$CLI" docs read output/brief.docx --full --json
"$CLI" slides read output/plan.pptx --full --json
```

Use openpyxl with data_only both true and false to compare the stored result and formula. Inspect the Word document’s final body elements in word/document.xml to catch the extra paragraph. With python-pptx check the title runs and the notes_slide text for both slides.
