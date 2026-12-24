"""Download public test documents from the pinned source and verify exact bytes."""
import hashlib, json, urllib.request
from pathlib import Path
for name in ['input','adobe','web','shots']:
    Path(name).mkdir(exist_ok=True)
for item in json.loads(Path('sources.json').read_text()):
    url=item['source']
    assert url.startswith('https://raw.githubusercontent.com/psd-tools/psd-tools/')
    with urllib.request.urlopen(url) as f: content=f.read()
    assert hashlib.sha256(content).hexdigest()==item['sha256']
    Path('input',item['id']+'.psd').write_bytes(content)
