# Editing a draft on December 27, 2026

We used Chrome 161.0.8219.4 on one M4 Mac running macOS 26.6.2. After a walkthrough we ran ChatGPT first, then Open WebUI first, then ChatGPT first. The signed-out ChatGPT website used the internet. Open WebUI 0.14.3 ran locally with its server running and sign-in disabled.

Seconds in round order. Opening ran from a fresh browser process until the message box accepted a character. The two edits ended when the last line appeared. We verified all of each 1 MB draft without sending a message.

| Job               | ChatGPT                      | Open WebUI                   |
| ----------------- | ---------------------------- | ---------------------------- |
| Open and type     | 0.876181, 0.653348, 0.710760 | 1.466456, 1.449602, 0.984364 |
| Paste 10,000 rows | 3.395778, 3.392460, 3.393605 | 0.630004, 0.630045, 0.630372 |
| Replace the draft | 1.642747, 1.641579, 1.640578 | 0.454866, 0.467251, 0.459144 |

Opening varied by 31.4% and 33.3% respectively (range divided by median). All three rounds count. The saved-chat test with Jan used a different Mac and separate scores.
