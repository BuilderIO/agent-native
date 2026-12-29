# Moving narration, a transparent title and a poster into a video editor

December 28, 2026. One Mac. This check did not affect grades.

Each timeline used the same muted video, narration from 0.3 to 9.6 seconds, a transparent title for the first three seconds and a PNG poster for the last three. There was no music. All four 1080p H.264 exports played to the end in QuickTime. The title let the picture show through. At seven seconds, the mean of each RGB channel was within 1.5 of the original on a 0 to 255 scale.

| Editor                      | Inputs alongside the video                                  | Picture length at 30 fps | Narration level per channel compared with the incoming WAV |
| --------------------------- | ----------------------------------------------------------- | ------------------------ | ---------------------------------------------------------- |
| Kdenlive 26.12              | Audacity mono WAV, HyperFrames title, GIMP poster           | 451 frames               | −3.02 dB                                                   |
| Shotcut                     | Same as Kdenlive                                            | 450 frames               | −3.01 dB                                                   |
| FilmCraft web               | SoundCraft stereo WAV, EffectCraft title, PhotoCraft poster | 450 frames               | Unchanged                                                  |
| DaVinci Resolve 21.2.2 free | Fairlight stereo WAV, Resolve title, PNG poster             | 450 frames               | Unchanged                                                  |

The SoundCraft WAV was already 3 dB lower per channel than the original recording. Compared with that recording, Kdenlive and Shotcut finished 3.47 dB lower, FilmCraft 3 dB lower and Resolve 0.74 dB lower. Fairlight noise reduction had changed the level before export. At 48 kHz the full 9.3 seconds of narration stayed in sync in all four files. We measured the files. Nobody listened to the audio.

Kdenlive kept its 25 fps setting after import until we changed it. Shotcut opened a prepared project on the second pass, so we did not test warnings for individual imports. FilmCraft ran in Chrome from a local server. Resolve used its script console and Deliver page. Its file ran 15.08 seconds with the timecode track. Its title used a PNG logo.
