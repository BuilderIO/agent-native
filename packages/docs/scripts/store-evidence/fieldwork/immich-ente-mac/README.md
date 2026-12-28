# Immich and Ente Photos on a Mac

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed the self-hosted web apps of Immich 4.0.1 and Ente Photos on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, in Chrome 159 without a visible window. Both servers ran on that Mac in a local Linux virtual machine. We used 300 files from our earlier Linux test, made from 13 photos by changing their dates and names. Each app did each job three times, we alternated which went first, and the middle time counts. Uploading ran from handing over the files until the first screen of new photos had loaded. Immich needed reloads for that. Downloading ran from the album’s download button until the ZIP was saved, and we checked every file. First sign-in ran from the first submit on a new browser until the first screen appeared. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more.

This was a separate test from the one with Google Photos. We read where each job ended from the page. Creating the album took under a second in both, so it doesn’t count. Ente’s times include encryption and decryption. We used Ente’s latest published server and web builds as of December 26. Ente: `ghcr.io/ente/server` sha256:a6017ea58c2499bc0c5818d368093e1e8e68fcc8c261c6c49cdcc981a03996e4 and `ghcr.io/ente/web` sha256:9e3daeb32c14115d428d8cddb927250a24c438dd40ec0cdd5ee25d5374e136af. Immich first in rounds 1 and 3, Ente in round 2. Each ZIP held the same 300 files, 128,281,123 bytes. Album creation took 474, 445 and 467 ms in Immich and 602, 609 and 615 ms in Ente.

This replaces the [Linux comparison](../immich-ente/README.md) on the site.

| App         | Task                                   |   Round 1 |   Round 2 |   Round 3 |
| ----------- | -------------------------------------- | --------: | --------: | --------: |
| Immich      | Upload 300 photos and see the new ones | 15471.855 | 15441.634 | 15573.952 |
| Immich      | Sign in on a new browser               |   302.738 |    303.33 |   283.048 |
| Immich      | Download 300 originals in one album    |  1584.346 |  1567.323 |  1575.467 |
| Ente Photos | Upload 300 photos and see the new ones | 12871.133 | 12689.447 | 12906.054 |
| Ente Photos | Sign in on a new browser               |  2924.714 |  2932.872 |  2957.705 |
| Ente Photos | Download 300 originals in one album    |  6247.524 |  6079.231 |  6132.008 |
