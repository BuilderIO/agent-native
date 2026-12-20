(function () {
  var dir = File($.fileName).parent;
  var target = File(dir.fsName + "/Summit.psd");
  if (target.exists) throw Error("Use an empty project directory");
  for (var j = 0; j < app.documents.length; j++)
    if (app.documents[j].name === "Mountain.jpg")
      throw Error("Close the photo first");
  var log = File(dir.fsName + "/create.txt");
  log.open("w");
  var doc = null;
  try {
    doc = app.open(File(dir.fsName + "/Mountain.jpg"));
    var label = [
      "Base exposure",
      "Soft light",
      "Color",
      "Multiply",
      "Screen",
      "Soft light",
      "Contrast",
      "Luminosity",
      "Temperature",
      "Details",
    ];
    var modes = [
      BlendMode.NORMAL,
      BlendMode.SOFTLIGHT,
      BlendMode.SOFTLIGHT,
      BlendMode.MULTIPLY,
      BlendMode.SCREEN,
      BlendMode.SOFTLIGHT,
      BlendMode.OVERLAY,
      BlendMode.LUMINOSITY,
      BlendMode.SOFTLIGHT,
      BlendMode.NORMAL,
    ];
    for (var i = 0; i < label.length; i++) {
      var layer = doc.layers[0].duplicate();
      layer.name = label[i];
      layer.blendMode = modes[i];
      layer.opacity = i === 9 ? 65 : 12;
      if (i === 1 || i === 5) layer.applyGaussianBlur(7);
      if (i === 9) layer.applyUnSharpMask(70, 1.5, 3);
    }
    doc.activeLayer = doc.layers[0];
    var options = new PhotoshopSaveOptions();
    options.layers = true;
    options.embedColorProfile = true;
    options.maximizeCompatibility = true;
    doc.saveAs(target, options, true, Extension.LOWERCASE);
    var size = [doc.layers.length, doc.width.as("px"), doc.height.as("px")];
    log.writeln("saved " + size.join(" "));
  } catch (e) {
    log.writeln(e.message + " at line " + e.line);
  } finally {
    if (doc) doc.close(SaveOptions.DONOTSAVECHANGES);
    log.close();
  }
})();
