# Syncing files between two Macs

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we synced files between two M4 Mac minis on the same network, from macOS 26.6.2 to 27.2. We timed each save until the second Mac had a complete, identical copy. We checked every file by its SHA-256 checksum. We used 400 files of 16 KiB in 20 folders, one 256 MiB file and an 8 MiB change in the middle of that file. We rotated the order and used the middle time of three rounds. The internet connection was about 750 Mbps up and 775 to 845 Mbps down.

Syncthing 2.2.0 connected directly. Its default wait of about 10 seconds before syncing counts. Dropbox Basic 283.4.6250 and Google Drive 135.0 used their servers. Drive streamed files, so its time includes downloading them when opened. The network route affects these times.

Both Macs were on the same subnet. We used identical generated files within each round and excluded the walkthrough. We started at the atomic save or close after the edit and stopped at the first matching checksum, then checked again. For the folder we read up to 16 files at once. Syncthing used direct TCP. The largest range divided by the median was 13.0%. The largest combined half round-trip time was 0.227 seconds. Each app went first once.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App          | Task                          | Round 1 | Round 2 | Round 3 |
| ------------ | ----------------------------- | ------: | ------: | ------: |
| Syncthing    | Sync 400 files of 16 KiB each |   13249 |   13244 |   13149 |
| Syncthing    | Sync one 256 MiB file         |   18047 |   18247 |   18624 |
| Syncthing    | Sync an 8 MiB edit            |   14578 |   14216 |   14093 |
| Dropbox      | Sync 400 files of 16 KiB each |   33937 |   36734 |   34076 |
| Dropbox      | Sync one 256 MiB file         |   16443 |   16428 |   16457 |
| Dropbox      | Sync an 8 MiB edit            |    6829 |    7728 |    6940 |
| Google Drive | Sync 400 files of 16 KiB each |   80872 |   81675 |   75246 |
| Google Drive | Sync one 256 MiB file         |   72412 |   79193 |   75183 |
| Google Drive | Sync an 8 MiB edit            |   81059 |   78715 |   74476 |
