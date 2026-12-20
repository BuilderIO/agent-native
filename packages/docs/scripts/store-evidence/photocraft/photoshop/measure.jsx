(function () {
  var folder = File($.fileName).parent;
  var input = File(folder.fsName + "/riviera.psd");
  if (!input.exists) throw Error("Missing sample");
  var output = File(folder.fsName + "/trials.tsv");
  if (!output.open("w")) throw Error("Cannot record results");
  try {
    output.writeln("version\ttrial\topenMs\tlayers\tactive");
    for (var i = 0; i < 8; i++) {
      void $.hiresTimer;
      var doc = app.open(input);
      try {
        var title = doc.activeLayer.name;
        var ms = $.hiresTimer / 1000;
        var row = [app.version, i, ms, doc.layers.length, title];
        output.writeln(row.join("\t"));
      } finally {
        doc.close(SaveOptions.DONOTSAVECHANGES);
      }
    }
  } finally {
    output.close();
  }
})();
