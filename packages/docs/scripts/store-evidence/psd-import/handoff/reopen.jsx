(function () {
  var dir = File($.fileName).parent;
  var log = File(dir.fsName + "/out/reopen.tsv");
  if (log.exists || !log.open("w"))
    throw Error("Expected a new handoff/out/reopen.tsv");
  function record(row) {
    log.writeln(row.join("\t"));
    log.close();
    log.open("a");
  }
  function inspect(layerList, counts) {
    for (var k = 0; k < layerList.length; k++) {
      var l = layerList[k];
      if (l.name === "Handoff" && l.typename === "ArtLayer") counts.marker++;
      else {
        var kind =
          l.typename === "LayerSet"
            ? "group"
            : String(l.kind).replace("LayerKind.", "");
        counts.kinds.push(kind);
      }
      if (l.typename === "LayerSet") inspect(l.layers, counts);
    }
  }
  function check(file, name, step) {
    if (!file.exists) {
      record([name, step, "miss"]);
      return;
    }
    var doc = null;
    try {
      for (var j = 0; j < app.documents.length; j++)
        if (app.documents[j].name === file.name) throw Error("Already open");
      var args = new ActionDescriptor();
      args.putPath(charIDToTypeID("null"), file);
      var n = app.documents.length;
      executeAction(charIDToTypeID("Opn "), args, DialogModes.NO);
      if (app.documents.length !== n + 1) throw Error("Document did not open");
      doc = app.activeDocument;
      var c = { marker: 0, kinds: [] };
      inspect(doc.layers, c);
      record([
        name,
        step,
        "opened",
        doc.width.as("px"),
        doc.height.as("px"),
        String(doc.bitsPerChannel),
        c.marker,
        c.kinds
          .sort(function (a, b) {
            return a < b ? -1 : a > b ? 1 : 0;
          })
          .join(","),
      ]);
    } catch (e) {
      record([
        name,
        step,
        "error",
        e.number,
        String(e.message).replace(/[\t\r\n]+/g, " "),
      ]);
    } finally {
      if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
    }
  }
  try {
    record([
      "file",
      "step",
      "result",
      "width",
      "height",
      "bits",
      "marker",
      "otherLayerTypes",
    ]);
    var original = Folder(dir.parent.fsName + "/input").getFiles("*.psd");
    for (var i = 0; i < original.length; i++) {
      var name = original[i].name;
      check(original[i], name, "original");
      check(File(dir.fsName + "/out/check-" + name), name, "returned");
    }
  } finally {
    log.close();
  }
})();
