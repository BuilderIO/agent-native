# Syncthing and Nextcloud between two Macs

Median of seven rounds per job · Mac · December 27, 2026

On December 27, 2026, we synced files between two M4 Mac minis with 16 GB of memory and macOS 26.6.2 on the same network, using Syncthing 2.2.0 and Nextcloud Desktop 35.0.7 with Nextcloud Server 35.0.4 on the sending Mac. We timed each save until the second Mac had a complete, identical copy, checked by SHA-256. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. Each app did each job seven times, we alternated which went first, and the middle time counts. We waited a random 31 to 60 seconds before each save.

Nextcloud’s client checks the server for changes about every 30 seconds, and we didn’t add its push service, so its times vary widely. Syncthing connected directly and waits about 10 seconds before syncing. One Nextcloud round stopped when our own connection to the server broke, so we ran its large file and edit again. This was a separate test from the one with Dropbox and Google Drive, on other Macs of the same kind. Syncthing ran in both, and we used it to put Nextcloud on the same scale.

Mac 17 sent and hosted the server (FrankenPHP 1.12.4, PostgreSQL 17.12); Mac 31 received. Ping 0.84 ms. Syncthing used direct TCP with relays, discovery and NAT off. Nextcloud's receiver reached the server through two small TCP forwarders, and the client was re-signed without sandbox entitlements. Jobs started with an atomic rename into the synced folder. Syncthing went first in rounds 1, 3, 5 and 7. In round 7 Nextcloud's 256 MiB copy failed because the forwarder broke; the whole round was run again, and its 256 MiB and edit times are used. All 42 counted copies matched. Application logs for rounds 1 to 3 weren't kept.

Syncthing's middle times in the [Dropbox test](../dropbox-sync/README.md) were 13249, 18247 and 14216 ms; here they were 13399, 15091 and 12169 ms.

This replaces the [Linux comparison](../syncthing-nextcloud/README.md) on the site.

| App       | Task                          |     1 |     2 |     3 |     4 |     5 |     6 |     7 |
| --------- | ----------------------------- | ----: | ----: | ----: | ----: | ----: | ----: | ----: |
| Syncthing | Sync 400 files of 16 KiB each | 10531 | 16910 | 11007 | 13399 | 13996 | 13198 | 14304 |
| Syncthing | Sync one 256 MiB file         | 16927 | 11376 | 18152 | 14367 | 15091 | 15631 | 14792 |
| Syncthing | Sync an 8 MiB edit            | 10853 | 15129 | 12177 | 12074 | 12377 | 12169 | 11959 |
| Nextcloud | Sync 400 files of 16 KiB each | 34035 | 24165 | 14589 | 20951 | 34833 | 11203 | 17986 |
| Nextcloud | Sync one 256 MiB file         | 13995 | 10922 | 19105 | 26449 | 13557 | 14500 | 29116 |
| Nextcloud | Sync an 8 MiB edit            |  8616 | 29836 | 17701 | 32488 | 67604 | 15760 | 35911 |
