# Syncthing and Nextcloud on Linux

December 26, 2026. We measured the wait for a second desktop to have the same files. Both ends ran on one machine with the internet disconnected. We didn’t measure network speed or test Dropbox or Google Drive.

Syncthing got 400 small files to the second folder in about 12 seconds, compared with 44 seconds for Nextcloud. Adding a 1 GiB file took about 16 seconds in Syncthing and 42 in Nextcloud.

Changing just 8 MiB in the middle of that file took almost as long as sending the whole thing. We waited 16 seconds in Syncthing and 41 in Nextcloud.

## Five rounds in seconds

| App       | Job                                       | Fastest | Median | Slowest |
| --------- | ----------------------------------------- | ------: | -----: | ------: |
| Syncthing | Add 400 small files in 20 folders         |   12.01 |  12.10 |   13.91 |
| Syncthing | Add one 1 GiB file                        |   15.60 |  15.64 |   18.43 |
| Syncthing | Change 8 MiB inside the synced 1 GiB file |   15.94 |  15.95 |   15.96 |
| Nextcloud | Add 400 small files in 20 folders         |   32.42 |  44.25 |   55.79 |
| Nextcloud | Add one 1 GiB file                        |   30.13 |  42.01 |   54.12 |
| Nextcloud | Change 8 MiB inside the synced 1 GiB file |   28.57 |  40.57 |   52.58 |

[Every counted wait](runs.csv) includes the round, order within the pair and idle time before each job. The timer used nanoseconds. The table rounds to hundredths of a second, and the scores use the original values.

Syncthing scored 100.00 (A) and kept that score when we left out each paired round in turn.

Nextcloud scored 34.44 (D). Leaving out one paired round at a time gave 32.11 to 37.14.

## What changed in the folder

1. Put a folder of 400 made-up inventory CSVs in the sending folder. The 20 subfolders held 20 files each, 32 KiB per file and 12.5 MiB in total.
2. Add a 1 GiB file of pseudorandom bytes to stand in for a large video export.
3. Replace the synced file under the same name. Only the 8 MiB starting at offset 508 MiB changed. The size stayed the same and the modification time advanced by one minute.

We generated new data for each pair and used identical bytes for both apps. Each turn started with a fresh project folder and a small untimed file to confirm the clients were connected. Files were ready outside the sync folder before each job. Preparing them and starting the apps took place outside the timer.

## What counted as finished

One Linux monotonic clock covered both sides. Timing began immediately before moving the prepared folder or file into place in a single rename on the sending side. We watched the receiving desktop’s local folder, so finishing the upload to Nextcloud Server alone couldn’t stop the timer.

We checked for the full set of paths and sizes at intervals of about 10 milliseconds. For the large file we also required a close after writing or a rename into place, and for the revision we checked bytes in the edited region. We recorded that instant, then compared the SHA-256 checksum of every file with the expected list. The files had to stay unchanged through the check and match again after a two-second pause. Neither verification pass added to the recorded wait.

We checked the expected and received lists for both apps before reading the times. All 30 ends matched twice. The first job left 400 files. Each later job left 401, and only the large file’s checksum changed after the edit.

## Why waits vary

We ran one practice pair, then five counted pairs. Syncthing went first in rounds 1, 3 and 5. Nextcloud went first in rounds 2 and 4. Only one product ran at a time. We paused for 3, 9, 15, 21 and 27 seconds respectively before each job in those rounds. The pauses kept us from always making a change at the same point in the apps’ checking cycles. They didn’t count toward the wait. We never asked either app to scan early.

The time each app spent noticing changes did count. [Syncthing’s file watcher](https://docs.syncthing.net/users/config.html) used its 10-second delay to group local changes and its full rescan setting of 3,600 seconds. [Nextcloud Desktop](https://docs.nextcloud.com/server/stable/user_manual/en/desktop/configfile.html) used its default 30-second interval for checking the server. There was no separate push service. A change just before a check can reach the other folder much sooner than one just after.

We used the median of all five waits per app and job. Each job took at least one second by median in at least one app. For each job we divided the median by the quicker median plus 100 milliseconds and used 1 for any result below 1. Each app’s score is 100 divided by the geometric mean of its three ratios. Every round counted.

## Setup and limits

We ran separate Linux clients with their own folders and settings on a private Docker network. The Ubuntu 24.04 host had 16 AMD EPYC 9B45 virtual CPUs and about 60 GiB of memory. Each side had six distinct logical CPUs and a 24 GiB memory limit. They shared the underlying disk and operating system. Separate computers, Wi-Fi, remote hosting and other server configurations can give different results.

- [Syncthing 2.2.0](https://github.com/syncthing/syncthing/releases/tag/v2.2.0) on both sides connected directly over TCP. We turned off global discovery, relays, NAT traversal, usage reporting and crash reporting.
- Two copies of [Nextcloud Desktop 35.0.7](https://github.com/nextcloud-releases/desktop/releases/tag/v35.0.7) kept full local copies through Nextcloud Server 35.0.4. The server used HTTP inside the isolated network. We used the [Nextcloud Apache setup](https://github.com/nextcloud/docker#base-version---apache) with MariaDB 12.3.4 at READ COMMITTED and Redis 8.12.2. The receiving client, server, database and Redis shared the receiver’s six logical CPUs, with 10, 8, 4 and 2 GiB of memory respectively.
