#target photoshop
(function () {
  var dir = File($.fileName).parent;
  var file = File(dir.parent.fsName + "/Summit.psd");
  var log = File(dir.fsName + "/desktop.tsv");
  if (!file.exists || log.exists || !log.open("w")) return;
  try {
    for (var i = 0; i < app.documents.length; i++) {
      if (app.documents[i].name === file.name) throw Error("Close Summit first");
    }
    log.writeln("round\ttotalMs\tbytes");
    for (var n = 0; n < 6; n++) {
      var path = File(dir.fsName + "/photoshop" + n + ".png");
      if (path.exists) throw Error("Output exists");
      var options = new PNGSaveOptions();
      options.compression = 6;
      var doc = null;
      try {
        var t = $.hiresTimer;
        doc = app.open(file);
        if (doc.activeLayer.name !== "Details") throw Error("Unexpected active layer");
        doc.activeLayer.invert();
        doc.saveAs(path, options, true, Extension.LOWERCASE);
        var elapsed = $.hiresTimer / 1000;
        log.writeln(n + "\t" + elapsed + "\t" + path.length);
      } finally {
        if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
      }
    }
  } catch (e) {
    log.writeln("ERROR\t" + e.message + " at " + e.line);
  } finally {
    log.close();
  }
})();
