"""Replay 60 pinned source fixtures. Python 3.9+ and LibreOffice, no Python packages."""
import argparse
import csv
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from io import BytesIO
import json
import math
import os
from pathlib import Path
import posixpath
import statistics
import subprocess
import sys
import tempfile
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from fields import cells, doc, slides, xml

ARCHIVES = {
    'xlsx': ('X', '7969db1f0ebdcae9cdafa7407f32e4d85f235ce156589db89944a6d4f52d500f'),
    'docx': ('W', '3ad478594f93740b9262e6bb8b9b4573b178767e1d3211e28f55fe7bd8de7f44'),
    'pptx': ('P', '02d06abee1eb9523d6ddbfadf46876fa83480720046c502c779f9ac684b27e45'),
}


def require(ok, why):
    if not ok:
        raise ValueError(why)


def audit(z):
    names = set(z.namelist())
    require(len(names) == len(z.namelist()) and z.testzip() is None, 'ZIP integrity')
    for name in names:
        if not name.endswith(('.xml', '.rels')):
            continue
        root = ET.fromstring(z.read(name))
        if name.endswith('.rels'):
            for r in root:
                if r.get('TargetMode') == 'External':
                    continue
                folder = posixpath.dirname(posixpath.dirname(name))
                part = posixpath.normpath(posixpath.join(folder, unquote(r.attrib['Target']))).lstrip('/')
                require(part in names, f'{name} missing {part}')


def answers(book, index):
    # Independent arithmetic on each original workbook's inputs, in grid.py.txt order.
    total = 0
    for i in range(2, 10):
        row = [int(book[f'{col}{i}'][1]) for col in 'BCDE']
        b, c, d, e = row
        total += c
        values = [
            sum(row), sum(row)/4, min(row), max(row), c-b, b*c,
            float((Decimal(c)/b).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)),
            int(c > 150), len(row), statistics.median(row), b+c-d-e, abs(c-b),
            total, c % 12, c//5, c**2, sum(x > 100 for x in row),
            sum(x for x in row if x > 100), (c-b)/4, sum(row)*3/10,
        ]
        yield f'F{i}', values[index-1]


def same_number(a, b):
    return isinstance(a, (float, int)) and math.isclose(a, b, rel_tol=1e-10, abs_tol=1e-10)


def spreadsheet(src, saved, name):
    a, b = cells(src), cells(saved)
    expected = dict(answers(a, int(name[1:3])))
    require({k for k, v in a.items() if v[0]} == set(expected), 'source formula coverage')
    require(all(same_number(a[k][1], v) for k, v in expected.items()), 'source cache')
    def sheets(z):
        return [(s.get('name'), s.get('state', 'visible')) for s in xml(z, 'xl/workbook.xml').find('sheets')]
    errors = [] if sheets(src) == sheets(saved) else ['sheets']
    formulas = caches = 0
    for key in sorted(a.keys() | b.keys()):
        if key not in a or key not in b:
            errors.append(key + '.presence')
            continue
        if a[key][0] != b[key][0]:
            errors.append(key + '.formula')
        elif key in expected:
            formulas += 1
        if key in expected:
            if same_number(b[key][1], expected[key]) and same_number(b[key][1], a[key][1]):
                caches += 1
            else:
                errors.append(key + '.cache')
        elif a[key][1] != b[key][1]:
            errors.append(key + '.value')
    return errors, '', formulas, caches


def word(z, raw):
    # These fixtures use left-to-right paragraphs. Retain the raw comparison separately.
    out = raw.copy()
    root = xml(z, 'word/document.xml')
    for i, p in enumerate(root.find('body')):
        k = str(i) + '.'
        if p.tag != 'p':
            continue
        tabs = p.findall('pPr/tabs/tab')
        out[k+'tabs/tab'] = [(t.get('val'), t.get('pos'), t.get('leader', 'none'))
                             for t in tabs if t.get('val') != 'clear']
        rtl = p.find('pPr/bidi')
        if rtl is not None and rtl.get('val') not in ('false', '0', 'off'):
            out[k+'rtl'] = True
            continue
        if out.get(k+'jc') == 'end':
            out[k+'jc'] = 'right'
        ind = p.find('pPr/ind')
        if ind is not None and 'start' in ind.attrib and 'left' not in ind.attrib:
            out[k+'ind'] = ind.get('start')
    return out


def changes(a, b):
    return [k for k in sorted(a.keys() | b.keys()) if a.get(k) != b.get(k)]


def compare(src, saved, name):
    if name.endswith('.xlsx'):
        return spreadsheet(src, saved, name)
    extract = doc if name.endswith('.docx') else slides
    a, b = extract(src), extract(saved)
    raw = {k: [a.get(k), b.get(k)] for k in changes(a, b)}
    if extract is doc:
        a, b = word(src, a), word(saved, b)
    else:
        require(a['slides'] == 3 and all(a[f'{i}.text'] for i in range(3)), 'slide coverage')
    return changes(a, b), json.dumps(raw, ensure_ascii=False, separators=(',', ':')) if raw else '', '', ''


def controls(folder):
    # Mutate only in-memory copies. Require detection at the intended field.
    for name, part, old, new, key in [
        ('X01.xlsx','xl/worksheets/sheet1.xml',b'SUM(B2:E2)',b'MIN(B2:E2)','F2.formula'),
        ('X01.xlsx','xl/worksheets/sheet1.xml',b'<v>333</v>',b'<v>334</v>','F2.cache'),
        ('W02.docx','word/document.xml',b'Heading2',b'Heading1','2.pStyle'),
        ('W04.docx','word/document.xml',b'Washers',b'Rivets','1.rows'),
        ('W08.docx','word/document.xml',b'pos="3500"',b'pos="3000"','1.tabs/tab'),
        ('W14.docx','word/document.xml',b'val="right"',b'val="center"','1.jc'),
        ('W19.docx','word/document.xml',b'left="720"',b'left="360"','2.ind'),
        ('P01.pptx','ppt/slides/slide1.xml',b'Attendance',b'Inventory','0.text'),
        ('P02.pptx','ppt/slides/slide1.xml',b'prst="rect"',b'prst="ellipse"','0.shapes'),
    ]:
        data = BytesIO()
        with ZipFile(folder/name) as src:
            with ZipFile(data, 'w') as test:
                for item in src.namelist():
                    original = src.read(item)
                    test.writestr(item, original.replace(old, new, 1) if item == part else original)
            with ZipFile(data) as changed:
                require(key in compare(src, changed, name)[0], f'control missed {name} {key}')
    print('9 deliberate changes detected')


def run(args, base):
    inputs, outputs, home, tmp = [base/x for x in ('inputs', 'outputs', 'home', 'tmp')]
    for folder in (inputs, outputs, home, tmp):
        folder.mkdir()
    with (HERE/'cases.csv').open(encoding='utf-8') as stream:
        labels = {row['file']: row['case'] for row in csv.DictReader(stream)}
    batches = {}
    for ext, (prefix, digest) in ARCHIVES.items():
        data = (args.archives/(ext+'.zip')).read_bytes()
        require(sha256(data).hexdigest() == digest, 'unexpected source archive ' + ext)
        names = [f'{prefix}{i:02}.{ext}' for i in range(1, 21)]
        with ZipFile(BytesIO(data)) as z:
            require(sorted(z.namelist()) == names, 'source manifest ' + ext)
            for name in names:
                (inputs/name).write_bytes(z.read(name))
        batches[ext] = names
    controls(inputs)
    env = dict(os.environ, HOME=str(home), CFFIXED_USER_HOME=str(home), TMPDIR=str(tmp)+os.sep,
               XDG_CONFIG_HOME=str(home/'.config'), XDG_CACHE_HOME=str(home/'.cache'))
    command = [str(args.soffice.resolve(strict=True)), '-env:UserInstallation='+(base/'profile').as_uri(),
               '--headless', '--nologo', '--norestore', '--nodefault']
    def invoke(extra):
        return subprocess.run(command+extra, cwd=base, env=env, check=True, timeout=180,
                              capture_output=True, text=True)
    version = invoke(['--version']).stdout.strip()
    print(version)
    rows = []
    for ext, names in batches.items():
        result = invoke(['--convert-to', ext, '--outdir', str(outputs)] +
                        [str(inputs/name) for name in names])
        if result.stderr:
            print('\n'.join(dict.fromkeys(result.stderr.splitlines())), file=sys.stderr)
        for name in names:
            original, saved = inputs/name, outputs/name
            raw = formulas = caches = ''
            package = 'fail'
            try:
                with ZipFile(original) as src, ZipFile(saved) as dest:
                    audit(src)
                    audit(dest)
                    package = 'pass'
                    errors, raw, formulas, caches = compare(src, dest, name)
            except Exception as exc:
                errors = [str(exc).replace(str(base), '<temp>')]
            rows.append([name, labels[name], version, package, 'fail' if errors else 'pass',
                         formulas, caches, raw, ' '.join(errors),
                         sha256(original.read_bytes()).hexdigest(),
                         sha256(saved.read_bytes()).hexdigest() if saved.exists() else ''])
        batch = rows[-len(names):]
        print(ext, sum(row[4]=='pass' for row in batch), 'of', len(batch), 'passed')
        for row in batch:
            if row[7] or row[8]:
                print(row[0], row[7], row[8])
    with args.csv.open('x', newline='', encoding='utf-8') as stream:
        writer = csv.writer(stream, lineterminator='\n')
        writer.writerow(['file','case','version','packages','key_content','formulas_matched',
                         'caches_matched','raw_word_or_slide_differences','errors','source_sha256','saved_sha256'])
        writer.writerows(rows)
    return int(any(row[4] != 'pass' for row in rows))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('soffice', type=Path)
    parser.add_argument('archives', type=Path)
    parser.add_argument('csv', type=Path, help='new output path')
    args = parser.parse_args()
    if args.csv.exists():
        parser.error('Use a new CSV filename')
    with tempfile.TemporaryDirectory(prefix='office-replay-') as tmp:
        sys.exit(run(args, Path(tmp).resolve()))
