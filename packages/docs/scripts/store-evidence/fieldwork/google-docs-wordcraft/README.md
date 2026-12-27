# Google Docs and WordCraft

December 27, 2026

We opened the same Word file in both apps in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 27.2. The file has 3,600 short paragraphs of invented text, about 116,000 words and no pictures. It is 1,026,202 bytes. Google Docs worked online and opened the file as a Word file, without converting it. WordCraft web 0.21.0 ran from a copy on that Mac.

Milliseconds in round order

| App         | Task                    | Times                             |
| ----------- | ----------------------- | --------------------------------- |
| Google Docs | Replace 3,599 matches   | 14698, 14892, 14973               |
| Google Docs | Undo 3,599 replacements | 29486, 20718, 29887, 14405, 20403 |
| Google Docs | Download a Word file    | 1199, 1084, 1130                  |
| WordCraft   | Replace 3,599 matches   | 522, 499, 540                     |
| WordCraft   | Undo 3,599 replacements | 352, 357, 378, 362, 344           |
| WordCraft   | Download a Word file    | 680, 694, 718                     |

## How we timed it

- Replacing started with the click on Replace All, with both words already filled in. Undoing started with the keyboard shortcut. Both ended at the last large change in the same central part of the window, followed by three quiet seconds that aren’t in the time.
- Google’s download started with the click on Microsoft Word (.docx) in the File menu. WordCraft’s started with its save command, followed at once by its command to save a copy. Both ended when Chrome reported the download complete.
- We counted both words in an exported file after every run. All counts were correct.
- Google Docs went first in rounds 1, 3 and 4. WordCraft went first in rounds 2 and 5.
- The connection measured 754 Mbps down and 697 up before round 1, and 808 down and 693 up after round 3.

## What to know

- Google returned the original Word file, byte for byte. WordCraft wrote a new file after an edit that we had undone.
- We timed WordCraft’s download about 20 minutes after Google’s last one. The first three WordCraft times, 89, 91 and 74 ms, came after an untimed save. We didn’t use them.
- WordCraft’s command to save a copy produced no download within 30 seconds when the edited document hadn’t been saved first. We tried that once.
- Jumping to the end and enlarging all the text took under a second in both apps in a trial run, so we left them out.
- Google Docs didn’t open a file twice as long. We waited six minutes.
- We planned to time pasting. We couldn’t get pasted text into WordCraft in our test setup, so we left that job out.
- Later on December 27 we tried again on an M2 Mac, with the publisher’s WordCraft web 0.21.0 in Google Chrome, a new blank document and clipboard access allowed. We pressed Command-V twice, each in a fresh document. The page stayed blank both times, although it received the copied text. Typing in the same editor worked. We didn’t check the desktop app.
