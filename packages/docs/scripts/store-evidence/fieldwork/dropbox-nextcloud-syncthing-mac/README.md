# Dropbox, Nextcloud and Syncthing between two Macs, December 28, 2026

On December 28, 2026, we synced files between two M4 Mac minis with macOS 26.6.2 on the same network, using Dropbox Basic 283.4.6250, Syncthing 2.2.0 and Nextcloud Desktop 35.0.7 with Nextcloud Server 35.0.4 on the sending Mac. We timed each save until the second Mac had a complete, identical copy, checked by SHA-256. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. Each app did each job five times, we changed which went first, and the middle time counts. We waited a random 30 to 60 seconds before each save.

Order: rounds 1 to 3 were Dropbox, Nextcloud, Syncthing; Nextcloud, Syncthing, Dropbox; Syncthing, Dropbox, Nextcloud. Rounds 4 and 5 repeated the first two orders. All 45 counted copies matched by SHA-256. A full practice run came first.

Dropbox synced through its servers. Syncthing connected directly and waits about 10 seconds before syncing. Nextcloud reached the sending Mac’s server through a connection we forwarded. In the third round that connection broke, so we ran Nextcloud’s small files again on a new set of files. Times varied widely between rounds for several jobs, so close middle times aren’t clear differences. Google Drive wasn’t in this test.

Nextcloud's first attempt at round 3 small files reached the 600 second limit with no match because the forwarded connection had dropped. It was excluded and rerun on a new seed.

## Times in milliseconds, rounds 1 to 5

| Job                           | Dropbox                           | Nextcloud                         | Syncthing                         |
| ----------------------------- | --------------------------------- | --------------------------------- | --------------------------------- |
| Sync 400 files of 16 KiB each | 58387, 61422, 57781, 61631, 56756 | 11919, 34809, 28454, 34233, 10658 | 14191, 13214, 10208, 12992, 15142 |
| Sync one 256 MiB file         | 15936, 16443, 29740, 14835, 17560 | 23899, 14502, 26591, 13114, 11063 | 10084, 14205, 9487, 14283, 12139  |
| Sync an 8 MiB edit            | 17234, 58687, 10775, 8438, 11801  | 25162, 27497, 31091, 17951, 11101 | 17897, 12143, 8909, 12278, 14747  |
