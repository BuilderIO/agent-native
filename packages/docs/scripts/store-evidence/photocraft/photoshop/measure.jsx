#target photoshop
(function () {
  var folder = File($.fileName).parent;
  var input = File(folder.fsName + "/riviera.psd");
  if (!input.exists) throw Error("Missing sample");
  var output = File(folder.fsName + "/trials.tsv");
  if (!output.open("w")) throw Error("Cannot record results");
  try {
    output.writeln("version\ttrial\topenMs\tlayers\tactive");
    for (var i=0;i<8;i++) {
      var t=$.hiresTimer;
      var doc=app.open(input);
      try {
        var title=doc.activeLayer.name;
        var ms=$.hiresTimer/1000;
        output.writeln(app.version+"\t"+i+"\t"+ms+"\t"+doc.layers.length+"\t"+title);
      } finally {doc.close(SaveOptions.DONOTSAVECHANGES);}
    }
  } finally {output.close();}
})();
