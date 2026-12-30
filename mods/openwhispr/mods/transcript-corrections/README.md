# Fix transcript terms

In OpenWhispr, open a note’s **Transcript**, then choose **Share** and **As Plain Text** under Export. With OpenWhispr in front, choose **Fix transcript terms** in the macOS menu bar. Use **Open text** to load the UTF-8 TXT file (up to 1 MB).

Enter one correction per line, for example `Myra Lee = Maya Li` and `Myra = Maya`. Matching is literal, case-sensitive and limited to whole phrases. The longest match wins. Replacements never run through another rule. Review the changes, then choose **Save corrected copy** and a new name. The note and original file stay unchanged.

Clear the rules to return to the original text. Close the panel to clear the working copy. Saved files remain on disk. The tool works locally without a model or Accessibility access for this file workflow. OpenWhispr itself requires Microphone access during setup.
