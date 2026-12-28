# Conductor, T3 Code and Emdash

December 28, 2026

December 28, 2026 · We used Conductor 0.107.2, T3 Code Beta and Emdash on one Mac with an M4, 16 GB of memory and macOS 27.0.1. Cloning used T3 Code 0.1.18 and Emdash 1.2.29. Reopening and the terminal used T3 Code 0.1.17 and Emdash 1.2.24. Nothing was sent to an AI model. Conductor was signed in, T3 Code had no AI provider set up and Emdash used OpenCode 2.6.7.

We recorded the screen at 60 frames a second. Each job ended at the last large change in the window, followed by five quiet seconds that don’t count. The apps took turns going first, and we used the middle time of three rounds.

For cloning, we copied a 21,501-file project and added up how long each app took to respond to every click and Return until the new project’s chat was ready for typing. Typing and our own pauses don’t count. Conductor needed four inputs and the others five. In the first round, our first click in Conductor did nothing, so we left that round out for all three apps and ran a fourth. In Conductor’s fourth round, a late redraw added about six seconds. We kept it.

For reopening, we quit all the apps and timed from a click in the Dock until the cloned project’s chat was ready for typing. Emdash took 8.2 seconds in the first round and about 3.4 seconds after that.

For the terminal, we pressed Return on a command that shows a 110 MB file with 5 million lines and timed until the last line appeared. Each app kept its usual terminal size. One Emdash run took 7.1 seconds while the others took about 3.

Milliseconds in round order. Cloning lists rounds 2 to 4. Round 1 was Conductor 30799, T3 Code 2478.4 and Emdash 5070.5.

| App       | Task                               | Times                     |
| --------- | ---------------------------------- | ------------------------- |
| Conductor | Show a 110 MB file in the terminal | 20251.6, 20530.3, 20630.4 |
| Conductor | Reopen the app                     | 1180.2, 1160.1, 1196.5    |
| Conductor | Clone a 21,501-file project        | 2025.5, 1982.7, 7946.8    |
| T3 Code   | Show a 110 MB file in the terminal | 2157.3, 1747.1, 1793.5    |
| T3 Code   | Reopen the app                     | 2151.8, 2357.9, 2187.7    |
| T3 Code   | Clone a 21,501-file project        | 2223.7, 2262.4, 2199.3    |
| Emdash    | Show a 110 MB file in the terminal | 2983.8, 2928.2, 7087.0    |
| Emdash    | Reopen the app                     | 8189.9, 3360.7, 3468.5    |
| Emdash    | Clone a 21,501-file project        | 4799.5, 4964.1, 4654.1    |
