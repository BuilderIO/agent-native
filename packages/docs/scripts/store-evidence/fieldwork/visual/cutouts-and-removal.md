# Cutouts, object removal and Smart Objects in the Mac apps

## PhotoCraft

We made these edits by mouse and menu in the PhotoCraft 0.24.6 Mac app on December 22, 2026, on an M4 Max with 48 GB of memory and macOS 27.2. We had first made them with the command-line tool that ships inside PhotoCraft. The review now uses the Mac app results.

We used a test copy of the app, signed separately and with its own settings folder. We exported each result as a PNG and compared it with the command-line one, channel by channel on a scale of 0 to 255, over both black and white.

| Edit                                  | Steps in the Mac app                                                                                                                                           | Compared with the command-line tool             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Owl, one click                        | Remove background                                                                                                                                              | Identical                                       |
| Owl, with a box                       | Object Selection tool with Hard Edge on. Drag from past the top left corner to past the bottom edge, 1,340 pixels across. Add a mask                           | Identical                                       |
| Bus, Edit → Content-Aware Fill        | Polygonal Lasso around the bus and its shadow. Press OK with the default settings: Auto sampling, Default color adaptation, no rotation, output to a new layer | 7.5% of pixels differ by more than eight levels |
| Bus, Edit → Fill → Content-Aware      | The same outline, with Color Adaptation on by default                                                                                                          | 6.4% of pixels differ by more than eight levels |
| Two stars (the review shows one)      | Rectangular Marquee around each star, then Edit → Content-Aware Fill with the default settings                                                                 | 0.1% of pixels differ by more than eight levels |
| Picture swap in a Smart Object        | Layer → Smart Objects → Replace Contents                                                                                                                       | Identical                                       |
| Picture swap in a warped Smart Object | The same command. The new picture loses the warp                                                                                                               | Identical                                       |

The bus comes out a little different each way, with the same problem. Content-Aware Fill covers it with repeated rock and leaves a visible outline. Edit → Fill leaves a block of sky in the hillside. The review shows Content-Aware Fill. Running it again in the app on the same outline gave an identical picture.

Edit → Content-Aware Fill opens in its own window, with brushes for the sampling area, fill settings and a preview pane.

Our first box around the owl stopped two pixels short of the bottom edge, and PhotoCraft also cut away a strip of the wing. The review shows the box that reached past the edge.

## Compositor

We repeated the owl, bus and star edits in Compositor 2.1.1 on the same Mac and day, with the same photos. Our test copy was signed separately, with network access, update checks and access to coding agents’ folders turned off.

| Edit               | Steps in Compositor                                                                                       | What we saw                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owl, Basic         | Filter → Remove Background with the default Basic setting                                                 | Nearly all of the background is gone. A patch stays between the feathers of the left ear. The outline is slightly jagged. The review shows this one   |
| Owl, Advanced      | The same command, set to Advanced                                                                         | A softer outline with the same patch. Photoshop keeps more of the wispy feathers than either                                                          |
| Bus and its shadow | Polygonal Lasso along the same outline as in PhotoCraft, then Edit → Content-Aware Fill, default settings | Believable ground. The hill is cut off sharply, and a pale patch of sky has two smudges in it. Much closer to Photoshop’s result than PhotoCraft’s is |
| Two stars          | Rectangular Marquee around each star, then Edit → Content-Aware Fill with the default settings            | Both stars are gone, with no visible mark                                                                                                             |

We judged these by eye at full size, next to the Photoshop and PhotoCraft exports. They don’t count toward any grade.
