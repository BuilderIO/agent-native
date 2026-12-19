"""Run python3 verify.py next to the original and exported SVG files."""
from pathlib import Path
import json
import xml.etree.ElementTree as ET
def inspect(filename):
    root = ET.parse(Path(__file__).parent / filename).getroot()
    nodes = list(root.iter('{http://www.w3.org/2000/svg}text'))
    return dict(file=filename, dimensions=root.get("viewBox"), textElements=len(nodes),
                strings=[''.join(node.itertext()).strip() for node in nodes],
                fontFamilies=sorted({node.get('font-family') for node in root.iter() if node.get('font-family')}))
records = [inspect(name) for name in ('pass.svg', 'Figma-pass.svg', 'Figma-text.svg', 'FigCraft-pass.svg')]
print(json.dumps(records, indent=2))
assert [x['textElements'] for x in records] == [11, 0, 11, 0]
assert records[0]['strings'] == records[2]['strings']
