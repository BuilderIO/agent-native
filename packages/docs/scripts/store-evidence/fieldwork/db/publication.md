# Which route reaches publication?

On December 20, 2026 we rendered the [editable DOT example](../../../../public/store-preview/samples/publication.dot.txt) with Viz.js 3.17.0 from the [Graphviz Online source archive](https://github.com/dreampuf/GraphvizOnline/tree/ecaf161aade6111e60f49abf03a5442a6f6beec5) used by the Store. The archive and entry page matched their expected SHA-256 digests. We inspected the [SVG](../../../../public/store-preview/samples/publication.svg) and ran the [optional Trace branch and Shortest route scripts](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/packages/mods/desktop/localWeb/graphvizMods.ts#L322-L470) against the rendered nodes in jsdom. The test sent menu and keyboard events and checked the highlighted nodes and arrows. It covered the renderer and mod scripts offline, without opening a desktop window or testing OmniGraffle.

| Action                                                            | Verified result                                                                                                 |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Render the original                                               | Five labeled nodes and six directed arrows.                                                                     |
| Find the shortest route from Draft to Publish                     | Draft → Editor → Publish, two arrows.                                                                           |
| Reverse the endpoints                                             | No directed route.                                                                                              |
| Trace from Art                                                    | Art, Proof and Publish. The loop between Art and Proof contributes two arrows and Proof → Publish adds a third. |
| Press Escape                                                      | Highlighting and the status message cleared. The original six arrows remained.                                  |
| Delete only the line containing Editor → Publish and render again | Draft → Art → Proof → Publish, three arrows.                                                                    |

The route with the fewest arrows need not be the quickest in real life. The drawing supplies no durations. The earlier [flowchart check](README.md) used a different example.
