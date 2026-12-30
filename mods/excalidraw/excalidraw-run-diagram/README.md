# Run diagram

Select a shape with an outgoing arrow and press the play button beside it. You can also choose **Run diagram** in the context menu or press Shift+Option+P on Mac and Shift+Alt+P elsewhere. Escape stops playback.

A pulse follows each bound arrow and lights up the next shape. Move the arrow tip to a different shape and run again to see the new route. Shapes with several outgoing arrows send all their pulses together. Each shape forwards the first arrival only, so even a loop ends.

Only actual bindings connect shapes. An arrow with a free tip ends in a spark. A start arrowhead reverses direction, two heads work both ways, and arrows without heads follow drawing order. Plain lines do not carry pulses.

Group selection starts every selected shape with a route. Frames follow their own connections. Locked shapes can receive and forward pulses. Arrow labels stay readable. Playback follows edits and stays out of the saved scene, undo history and exports. With reduced motion, the route lights up one step at a time.

This package targets the Excalidraw web editor at a2ec2889babf7d2295469c6d90ebe77fae57df84. Install and launch it with `npx an-mod excalidraw excalidraw-run-diagram`.
