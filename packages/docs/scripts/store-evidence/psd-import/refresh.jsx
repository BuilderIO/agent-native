(function () {
  var dir = File($.fileName).parent,
    src = File(dir.fsName + "/Summit.psd");
  var output = File(dir.fsName + "/refresh-adobe.tsv");
  if (output.exists || !output.open("w")) return;
  function line(s) {
    output.writeln(s);
    output.close();
    output.open("a");
  }
  try {
    for (var j = 0; j < app.documents.length; j++)
      if (app.documents[j].name === "Summit.psd")
        throw Error("Close Summit first");
    line("round\topenMs\tinvertMs\tpngMs\tjpegMs\tpngBytes\tjpegBytes");
    for (var k = 0; k < 6; k++) {
      var doc = null;
      try {
        var pngFile = File(dir.fsName + "/refreshed" + k + ".png"),
          jpgFile = File(dir.fsName + "/refreshed" + k + ".jpg");
        if (pngFile.exists || jpgFile.exists)
          throw Error("Output already exists");
        var png = new PNGSaveOptions();
        png.compression = 6;
        var jpg = new JPEGSaveOptions();
        jpg.quality = 10;
        void $.hiresTimer;
        doc = app.open(src);
        var layer = doc.activeLayer;
        var title = layer.name;
        app.refresh();
        var open = $.hiresTimer / 1000;
        if (title !== "Details" || doc.layers.length !== 11)
          throw Error("Wrong PSD");
        var prev = doc.activeHistoryState;
        void $.hiresTimer;
        layer.invert();
        app.refresh();
        var edit = $.hiresTimer / 1000;
        doc.activeHistoryState = prev;
        void $.hiresTimer;
        doc.saveAs(pngFile, png, true, Extension.LOWERCASE);
        var p = $.hiresTimer / 1000;
        void $.hiresTimer;
        doc.saveAs(jpgFile, jpg, true, Extension.LOWERCASE);
        var q = $.hiresTimer / 1000;
        line([k, open, edit, p, q, pngFile.length, jpgFile.length].join("\t"));
      } finally {
        if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
      }
    }
  } catch (e) {
    line(e.message + " at line " + e.line);
  } finally {
    output.close();
  }
})();
