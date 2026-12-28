# SolidCraft and FreeCAD on a Mac on December 28, 2026

Mac mini (M4, 16 GB, macOS 26.7). SolidCraft 0.76.0 and FreeCAD 26.3.0, both as Mac apps. SolidCraft ran first in rounds one and three, FreeCAD in round two.

The model is a plate with 1,200 holes, made natively in each app. Jobs: rebuild after changing the width from 80 to 60 mm (volume 30,575.222 to 20,575.222 mm³ in both), open the assembly (two pins on joints) and open the drawing (four views).

A job ends at the last change on screen, ignoring notices that fade by themselves. Frame uncertainty is about 17 ms. The rebuild clock starts at the first key press and includes SolidCraft's progress bar (the shape appears at about 2.8 s). The assembly time leaves out SolidCraft's fading "Opened" notice (last changes at 6447.9, 6461.5 and 6445.4 ms) and includes FreeCAD's side panel (the model appears at about 6.13 s).

## Results in milliseconds

| Job      | SolidCraft rounds        | Middle | FreeCAD rounds              |  Middle |
| -------- | ------------------------ | -----: | --------------------------- | ------: |
| Rebuild  | 3187.4 / 3193.8 / 3184.6 | 3187.4 | 6600.6 / 6596.5 / 6624.3    |  6600.6 |
| Assembly | 1031.2 / 1061.5 / 1045.4 | 1045.4 | 6332.4 / 6346.5 / 6348.4    |  6346.5 |
| Drawing  | 6762.6 / 6799.7 / 6733.9 | 6762.6 | 18723.2 / 18544.0 / 18617.8 | 18617.8 |

Scored on these three jobs alone, SolidCraft is A (100) and FreeCAD D (32.12). Counting the fading notice, FreeCAD would be C (56.83). SOLIDWORKS was not in this test, so the guide's speed grades still come from the Windows test, which includes it.
