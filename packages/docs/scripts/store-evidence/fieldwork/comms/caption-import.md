# Moving timed captions into Clips

We checked the [Clips transcript parser](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/clips/shared/transcript-import.ts#L120-L174) offline on December 20, 2026. Both the [file picker](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/clips/app/components/player/transcript-import-button.tsx#L129-L151) and the [import action](https://github.com/BuilderIO/agent-native/blob/6283471f7acc1e9df827384fc233993a8a7dc1fc/templates/clips/actions/import-transcript.ts#L95-L105) use it. We supplied text directly with the duration of the [four-second practice clip](../../../../public/store-preview/samples/mint-square.mp4). Its 96 frames have no audio.

In the [subtitle file](../../../../public/store-preview/samples/mint-square.srt), “Choose mint” runs from 0.5 to 1.75 seconds. “Follow the square” runs from 2.5 to 3.75 seconds. We checked the text and both endpoints of every returned caption. Each variation starts from the original file.

| Input                                                                            | What the parser returned                                      |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Original SRT                                                                     | Both lines and all four times matched.                        |
| Same cues in WebVTT with a WEBVTT header, decimal points and no sequence numbers | Both lines and all four times matched.                        |
| End the first caption at 3 seconds                                               | It ended at 2.5 seconds when the next one started.            |
| End the second at 4.8 seconds                                                    | It ended at 4 seconds with the clip.                          |
| Start both at 0.5 seconds                                                        | The two lines joined into one caption ending at 3.75 seconds. |
| End the first at 0.4 seconds                                                     | Rejected the reversed range on line 2.                        |
| Move the second to 5.5–6.75 seconds                                              | Rejected the late start on line 6.                            |
| Keep only the two lines of dialogue                                              | Rejected the missing timestamp on line 1.                     |

Keep the source file when captions overlap. If you trim a recording, check the timestamps against the new cut. These checks covered parsing only. We did not upload a video, replace a saved transcript or test speech recognition.

The [earlier export check](README.md#repeat-the-checks) used five different [Atlas captions](atlas.srt). Ten downloads across two builds matched that file byte for byte.
