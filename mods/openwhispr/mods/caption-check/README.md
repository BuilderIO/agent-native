# Check captions

In OpenWhispr, open a note’s **Transcript**, then choose **Share** and **As Subtitles** under Export. **SRT times can be inaccurate, especially for imported audio. The tool preserves the supplied times.** Check them against the recording before publishing.

With OpenWhispr in front, choose **Check captions** in the macOS menu bar and open the exported subtitle file. Use plain UTF-8 subtitles up to 1 MB and 10,000 cues. Review overlaps, reading speeds above 20 characters per second and captions that exceed two lines of 42 characters. Correct invalid or out-of-order timestamps in the source before conversion.

**Save WebVTT** creates a new file, rewraps long lines and leaves out the report. It cannot reconstruct timing or preserve subtitle styling. Close the panel to clear the report. Original and saved files remain on disk. The tool runs locally without a model or Accessibility access. OpenWhispr itself requires Microphone access during setup.
