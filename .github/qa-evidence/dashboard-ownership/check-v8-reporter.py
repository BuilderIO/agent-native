"""Run from any directory using Node 22.6+; generated heap tables remain temporary."""
import array
import json
import pathlib
import subprocess
import tempfile

scripts = pathlib.Path(__file__).resolve().parents[3] / "templates/design/scripts"
with tempfile.TemporaryDirectory() as tmp:
    cwd = pathlib.Path(tmp)
    def node(*args):
        return subprocess.check_output(["node", *args], cwd=cwd)
    node("-e", """
      globalThis.fixture = Array.from({length:6000}, () => ({
        selectors:[],capabilities:[],dataAttributes:{},children:[],instance:{}
      }));
      require('node:v8').writeHeapSnapshot('fixture.heapsnapshot');
    """)
    heap = json.loads((cwd / "fixture.heapsnapshot").read_text())
    graph = cwd / "graph"
    graph.write_text(json.dumps({key: heap[key] for key in ["snapshot","strings"]}))
    for table in ["nodes","edges","locations"]:
        graph.with_suffix("." + table).write_bytes(array.array("I",(i & 0xffffffff for i in heap[table])).tobytes())
    fields = heap["snapshot"]["meta"]["location_fields"]
    ids = heap["locations"][fields.index("script_id")::len(fields)]
    (cwd / "scripts.json").write_text(json.dumps({str(i): "fixture.js" for i in ids}))
    (cwd / "owners.json").write_bytes(node(scripts / "summarize-object-owners.ts", graph, "scripts.json"))
    source_map = cwd / "build/client/assets/fixture.js.map"
    source_map.parent.mkdir(parents=True)
    for kind, data in [
        ("empty", dict(version=3,sources=[],names=[],mappings="")),
        ("invalid", "{invalid"),
        ("valid", dict(version=3,sources=["fixture.ts"],names=[],mappings="AAAA")),
    ]:
        source_map.write_text(data if isinstance(data,str) else json.dumps(data))
        args = [scripts / "decorate-object-owners.ts","owners.json","locations.json"]
        output = node(*args)
        source_map.unlink()
        assert node(*args,"--replay") == output
        report = json.loads(output)
        coverage = report["sourceCoverage"]
        assert coverage["mappedNonStringBytes"] + coverage["unmappedNonStringBytes"] == report["strongNonStringBytes"]
        assert sum(report["exclusiveDominatorBytes"].values()) == report["strongNonStringBytes"]
        assert sum(coverage["unmappedBuckets"].values()) == coverage["unmappedNonStringBytes"]
        assert (coverage["mappedNonStringBytes"] > 0) == (kind == "valid")
        if kind != "valid":
            reason = "invalidMap" if kind == "invalid" else "unmappedEntry"
            assert coverage["unmappedBuckets"][reason] > 0
        print(kind, coverage)
