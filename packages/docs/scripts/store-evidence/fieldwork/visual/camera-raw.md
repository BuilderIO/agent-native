# Opening camera RAW files in PhotoCraft

We opened ten RAW files with the command-line tool inside [PhotoCraft 0.24.6](https://github.com/storytold/photocraft/releases/tag/v0.24.6) on December 22, 2026. The tool reported developing every file from its RAW data into a 16-bit image. We exported each one as a JPEG and looked at it. All ten showed the photograph correctly framed, with no obvious damage. We didn't compare them with Photoshop or judge their color.

PhotoCraft's [file format notes](https://github.com/storytold/photocraft/blob/v0.24.6/docs/file-format-parity.md) for this version still list CR3 as unsupported. The app developed all six CR3 files we tried.

This page covers the command-line tool. We also tried [one photo in the web edition](camera-raw-web.md).

| Camera                  | Format | Image size  | SHA-256 of the file                                                |
| ----------------------- | ------ | ----------- | ------------------------------------------------------------------ |
| Canon EOS M50           | CR3    | 4000 × 4000 | `15384b775867ec4c42b11882837f1e368cedc0561832ffab271221e6bb80be4c` |
| Canon EOS 90D           | CR3    | 6960 × 4640 | `e47981d90142291a2bd7ba5a3dea51a25fff72ad3dad83dd2d2698f3ef5f59a8` |
| Canon EOS R6            | CR3    | 3408 × 2272 | `74abb0a113d075ad9887a058082f40dd2a938c4813a08474d82356f11a027778` |
| Canon EOS RP            | CR3    | 3888 × 2592 | `4a859ab137f792aedaf3416b0aad1497ebaab02052a49453902e226699154aa7` |
| Canon EOS R5            | CR3    | 5088 × 3392 | `10a1116bd00e92314b09382b403f76706b1eeab3ce33234a6c75fe25ed289756` |
| Canon EOS R7            | CR3    | 6960 × 4640 | `887439cb1a45becd6a5c85fe75ae10e6c520a9f13a8b9ed077c6cf5d7c37700c` |
| Canon EOS 6D            | CR2    | 5472 × 3648 | `360842779d08fe4805b4a2fe4979f06fdc6da982c85c3acb181f25bcf4c9f536` |
| Nikon D750              | NEF    | 6032 × 4032 | `e4a3f85e014275fc0a47600a373af95ec850872a5f6cf87649bcaa42b77ef2e4` |
| Sony ILCE-7M3           | ARW    | 6000 × 4000 | `250784580ea527442c09004417bb0eead484f2bf3ee8f9121a776ac65bb50d0f` |
| Canon PowerShot SX40 HS | DNG    | 4072 × 3044 | `dab360e60b94a3f011dd154577f3e7305febd3d497d47379cc4a64b383c48e1f` |

PhotoCraft had no color calibration for the EOS M50 and said so. For the other cameras apart from the PowerShot, it matched color to the JPEG stored in the file. The files come from [raw.pixls.us](https://raw.pixls.us/) and are in the public domain (CC0).

To repeat this, download a file, check its hash and run `photocraft-cli convert photo.CR3 photo.jpg`. The tool prints how it developed the file.
