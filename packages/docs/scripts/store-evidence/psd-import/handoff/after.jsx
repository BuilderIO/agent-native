(function () {
  var dir = File($.fileName).parent;
  var out = File(dir.fsName + "/adobe-returned.tsv");
  var target = Folder(dir.fsName + "/adobe");
  if (!target.exists || target.getFiles().length)
    throw Error("Expected an empty Adobe output folder");
  if (!out.open("w")) throw Error("Cannot write export log");
  var files = Folder(dir.fsName + "/out").getFiles("*.psd");
  function line(s) {
    out.writeln(s);
    out.close();
    out.open("a");
  }
  function openCopy(file) {
    var args = new ActionDescriptor();
    args.putPath(charIDToTypeID("null"), file);
    var count = app.documents.length;
    executeAction(charIDToTypeID("Opn "), args, DialogModes.NO);
    if (app.documents.length !== count + 1) throw Error("Unexpected open");
    return app.activeDocument;
  }
  try {
    line("app\t" + app.version);
    for (var i = 0; i < files.length; i++) {
      var file = files[i],
        doc = null;
      try {
        for (var j = 0; j < app.documents.length; j++)
          if (app.documents[j].name === file.name) throw Error("Already open");
        doc = openCopy(file);
        var width = doc.width.as("px");
        var height = doc.height.as("px");
        var row = [file.name, "open", width, height, doc.layers.length];
        line(row.join("\t"));
        if (doc.bitsPerChannel !== BitsPerChannelType.EIGHT) {
          line(file.name + "\tunsupported bit depth for PNG");
          continue;
        }
        var png = new PNGSaveOptions();
        png.compression = 2;
        var filename = file.name.replace(/\.psd$/i, ".png");
        var dest = File(dir.fsName + "/adobe/" + filename);
        doc.saveAs(dest, png, true, Extension.LOWERCASE);
        line(file.name + "\texport");
      } catch (e) {
        line(file.name + "\terror\t" + e.message + "\t" + e.line);
      } finally {
        if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
      }
    }
    line("DONE");
  } finally {
    out.close();
  }
})();
