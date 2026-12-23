# AI Fill source experiment

[The source patch](ai-fill-lab.patch) targets [Compositor 2.1.1](https://github.com/robbietilton/Compositor/tree/6fe28ab920c6e558461f92f90643f779501d1478). Keep its [MIT license](https://github.com/robbietilton/Compositor/blob/6fe28ab920c6e558461f92f90643f779501d1478/LICENSE), copyright notice and third-party notices with the build. The official Store bundle stays untouched.

For an isolated test build, apply the patch at the project root and include HostedFill.swift in the app target. With AI_FILL_SIMULATED=1 and a private socket inherited on descriptor 3, Content-Aware Fill sends a bounded PNG crop, grayscale selection and optional description to the simulator. The socket carries newline-delimited JSON with a request ID and an edit or cancel action. Only a matching PNG reply can create a masked layer. Normal launches continue using the local filter.

The test host uses Desktop's shared image validation and blending functions with a simulated provider. This experiment has no provider sign-in or network listener. It is excluded from the Store catalog.
