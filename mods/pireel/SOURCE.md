# Pireel for Desktop

This unofficial edition builds [Pireel Studio](https://github.com/pireel/pireel/tree/f5a06e00da77573c52b324864a3742f5ca706aa5) locally under [AGPL-3.0-only](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md). Desktop fetches the pinned source, applies [the local changes](001-local.patch), installs dependencies from its frozen lockfile without lifecycle scripts and runs the Studio OSS Vite build. The optional mods each include their complete source changes. Apply them after the local changes, in either order.

The local changes open the transcript editor, add manual captions for the first video clip, preserve the outer word times when correcting text, and route exports through Desktop downloads. The editor saves a single local workspace in its own browser profile. Its media library accepts PNG, JPEG, WebP, GIF, MP4, WebM, M4A and MP3 files up to 100 MiB per upload. Removing a library entry leaves the media available to existing projects. Keep the original media and export finished edits.

Hosted AI, automatic transcription, online media and cloud backup are unavailable. The preview runs project scripts inside the isolated editor. Only use trusted projects.

The screenshots show a sample clip made with [James Wheeler’s photograph of Moraine Lake](https://www.pexels.com/photo/lake-and-mountain-417074/) under the Pexels License.
