(function () {
  var dir = File($.fileName).parent;
  var output = File(dir.fsName + "/layer-results.tsv");
  var sid = stringIDToTypeID;
  function write(label, value) {
    output.writeln(label + "\t" + value);
  }
  function descriptor(doc, name) {
    if (app.activeDocument.id !== doc.id) throw Error("Unexpected document");
    doc.activeLayer = doc.artLayers.getByName(name);
    var ref = new ActionReference();
    ref.putEnumerated(sid("layer"), sid("ordinal"), sid("targetEnum"));
    return executeActionGet(ref);
  }
  function filters(layer, label) {
    var list = layer
      .getObjectValue(sid("smartObject"))
      .getList(sid("filterFX"));
    write(label + " count", list.count);
    var item = list.getObjectValue(0);
    write(label + " name", item.getString(sid("name")));
    write(label + " enabled", item.getBoolean(sid("enabled")));
    write(label + " ID", item.getInteger(sid("filterID")));
    var radius = item
      .getObjectValue(sid("filter"))
      .getUnitDoubleValue(sid("radius"));
    write(label + " radius", radius);
  }
  function inspect(file, read) {
    var copy = File(dir.fsName + "/" + file);
    if (!copy.exists) throw Error("Missing " + file);
    for (var i = 0; i < app.documents.length; i++) {
      if (app.documents[i].name.toLowerCase() === file)
        throw Error("Already open");
    }
    var doc = app.open(copy);
    try {
      read(doc);
    } finally {
      doc.close(SaveOptions.DONOTSAVECHANGES);
    }
  }
  if (output.exists || !output.open("w")) return;
  try {
    write("Photoshop", app.version);
    inspect("probe-smart.psd", function (doc) {
      filters(descriptor(doc, "HELLO"), "PhotoCraft");
    });
    inspect("probe-mask.psd", function (doc) {
      var layers = ["Exposure 1", "Spring / Title"];
      var keys = ["hasUserMask", "userMaskEnabled", "userMaskLinked"];
      for (var i = 0; i < layers.length; i++) {
        var layer = descriptor(doc, layers[i]);
        for (var j = 0; j < keys.length; j++)
          write(layers[i] + " " + keys[j], layer.getBoolean(sid(keys[j])));
      }
    });
    var size = new UnitValue(200, "px");
    var fill = DocumentFill.TRANSPARENT;
    var mode = NewDocumentMode.RGB;
    var control = app.documents.add(size, size, 72, "Blur control", mode, fill);
    try {
      var layer = control.artLayers.add();
      layer.name = "Square";
      var black = new SolidColor();
      black.rgb.red = black.rgb.green = black.rgb.blue = 0;
      control.selection.selectAll();
      control.selection.fill(black);
      control.selection.deselect();
      if (app.activeDocument.id !== control.id)
        throw Error("Unexpected document");
      var place = sid("newPlacedLayer");
      executeAction(place, new ActionDescriptor(), DialogModes.NO);
      var blur = new ActionDescriptor();
      blur.putUnitDouble(sid("radius"), sid("pixelsUnit"), 1);
      executeAction(sid("gaussianBlur"), blur, DialogModes.NO);
      filters(descriptor(control, control.activeLayer.name), "Photoshop");
    } finally {
      control.close(SaveOptions.DONOTSAVECHANGES);
    }
  } catch (err) {
    write("Error on line " + err.line, err.message);
  } finally {
    output.close();
  }
})();
