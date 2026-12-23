"""Field extraction adapted from fieldwork/office/fidelity/check.py.txt.
Includes slide size. Raw Word fields retain the original comparison rules.
"""
import posixpath
import xml.etree.ElementTree as ET

def xml(z, k):
    e = ET.fromstring(z.read(k))
    for a in e.iter():
        a.tag = a.tag.split('}')[-1]
        a.attrib = {k.split('}')[-1]: v for (k, v) in a.attrib.items()}
    return e

def texts(e):
    return ''.join((a.text or '' for a in e.iter('t')))

def cells(z):
    s = [texts(a) for a in xml(z, 'xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in z.namelist() else []
    out = {}
    for c in xml(z, 'xl/worksheets/sheet1.xml').iter('c'):
        v = c.findtext('v')
        t = c.get('t', 'n')
        if t == 's':
            v = s[int(v)]
        elif t == 'inlineStr':
            v = texts(c)
        elif t == 'n' and v is not None:
            v = float(v)
        out[c.get('r')] = [c.findtext('f', ''), v]
    return out

def attr(e, path, field='val', default=''):
    a = e.find(path)
    return a.get(field, default) if a is not None else default

def doc(z):
    root = xml(z, 'word/document.xml').find('body')
    rel = {a.get('Id'): a.get('Target') for a in xml(z, 'word/_rels/document.xml.rels')}
    result = {}
    for (i, a) in enumerate(root):
        if a.tag == 'sectPr':
            continue
        k = str(i) + '.'
        result[k + 'block'] = a.tag
        if a.tag == 'tbl':
            result[k + 'rows'] = [[texts(c) for c in r.findall('tc')] for r in a.findall('tr')]
            continue
        result[k + 'text'] = texts(a)
        for tag in ['br', 'tab', 'bookmarkStart', 'hyperlink']:
            values = [rel.get(b.get('id')) if tag == 'hyperlink' else b.get('type', b.get('name', 'present')) for b in a.iter(tag) if tag != 'tab' or b.get('pos') is None]
            if values:
                result[k + tag] = values
        for (path, field) in [('pStyle', 'val'), ('numPr/ilvl', 'val'), ('jc', 'val'), ('ind', 'left'), ('tabs/tab', 'pos')]:
            v = attr(a, 'pPr/' + path, field)
            if v and v not in ['Normal', 'left']:
                result[k + path] = v
        if a.find('pPr/numPr') is not None:
            num = attr(a, 'pPr/numPr/numId')
            lvl = attr(a, 'pPr/numPr/ilvl') or '0'
            numbering = xml(z, 'word/numbering.xml') if 'word/numbering.xml' in z.namelist() else ET.Element('empty')
            abstract = attr(numbering, f"num[@numId='{num}']/abstractNumId")
            result[k + 'list'] = attr(numbering, f"abstractNum[@abstractNumId='{abstract}']/lvl[@ilvl='{lvl}']/numFmt", default='unresolved')
        if a.find('.//bookmarkStart') is not None:
            result[k + 'paired'] = all((a.find(".//bookmarkEnd[@id='" + b.get('id') + "']") is not None for b in a.iter('bookmarkStart')))
        if a.find('.//br') is not None or a.find('.//r/tab') is not None:
            result[k + 'sequence'] = ''.join((x.text or '' if x.tag == 't' else '<' + x.tag + '>' for r in a.iter('r') for x in r if x.tag in ['t', 'br', 'tab']))
        for tag in ['b', 'i', 'u', 'strike', 'vertAlign', 'highlight']:
            vals = []
            for r in a.iter('r'):
                v = attr(r, 'rPr/' + tag, default='yes') if r.find('rPr/' + tag) is not None else ''
                if v and v not in ['0', 'false', 'none']:
                    vals.append([texts(r), v if tag in ['vertAlign', 'highlight'] else 'yes'])
            if vals:
                result[k + tag] = vals
    return result

def relations(z, part):
    folder = posixpath.dirname(part)
    return {a.get('Id'): a.get('Target') if a.get('TargetMode') == 'External' else posixpath.normpath(folder + '/' + a.get('Target')).lstrip('/') if not a.get('Target').startswith('/') else a.get('Target')[1:] for a in xml(z, folder + '/_rels/' + posixpath.basename(part) + '.rels')}

def slides(z):
    main = 'ppt/presentation.xml'
    rels = relations(z, main)
    parts = [rels[a.get('id')] for a in xml(z, main).find('sldIdLst')]
    out = {'slides': len(parts), 'size': [attr(xml(z, main), 'sldSz', dim) for dim in ('cx', 'cy')]}
    for (i, part) in enumerate(parts):
        s = xml(z, part)
        r = relations(z, part)
        k = str(i) + '.'
        out[k + 'text'] = [texts(a) for a in s.iter('p') if texts(a)]
        out[k + 'shapes'] = [attr(a, 'spPr/prstGeom', 'prst', 'rect') for a in s.iter('sp')]
        out[k + 'bg'] = attr(s, './/bg/bgPr/solidFill/srgbClr')
        if s.find('.//tbl') is not None:
            out[k + 'rows'] = [[texts(c) for c in tr.findall('tc')] for tr in s.iter('tr')]
        out[k + 'geometry'] = [[round(int(attr(a, 'spPr/xfrm/' + t, c, '0')) / 12700, 1) for (t, c) in [('off', 'x'), ('off', 'y'), ('ext', 'cx'), ('ext', 'cy')]] for a in s.iter('sp')]
        for tag in ['b', 'i', 'u']:
            vals = [texts(a) for a in s.iter('r') if attr(a, 'rPr', tag) not in ['', '0', 'false', 'none']]
            if vals:
                out[k + tag] = vals
        for tag in ['buChar', 'highlight', 'tbl', 'chart']:
            count = len(list(s.iter(tag)))
            if count:
                out[k + tag] = count
        for (tag, field) in [('xfrm', 'rot'), ('pPr', 'algn'), ('alpha', 'val')]:
            vals = [a.get(field) for a in s.iter(tag) if a.get(field) not in [None, '0', 'l', '100000']]
            if vals:
                out[k + tag] = vals
        links = [r.get(a.get('id')) for a in s.iter('hlinkClick')]
        if links:
            out[k + 'links'] = links
        for a in s.iter('chart'):
            chart = xml(z, r[a.get('id')])
            out[k + 'chartType'] = [a.tag for a in chart.find('.//plotArea') if a.tag.endswith('Chart')]
            out[k + 'series'] = [b.text for b in chart.findall('.//ser//pt/v')]
        for target in r.values():
            if 'notesSlides/' in target:
                vals = [texts(a) for a in xml(z, target).iter('sp') if attr(a, './/ph', 'type') == 'body' and texts(a)]
                if vals:
                    out[k + 'notes'] = vals
    return out
