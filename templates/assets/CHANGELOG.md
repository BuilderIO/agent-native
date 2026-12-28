# Changelog

All notable user-facing changes to Assets are documented here. Open it any
time from the command menu (Cmd+K → "What's new") or from Settings.

## 2026-12-09

### Fixed

- The Google sign-in button now shows a loading spinner while sign-in is starting.

## 2026-12-06

### Fixed

- Fixed the in-app agent being refused when it opens the asset picker or generates an image or video.

## 2026-11-25

### Added

- Agents connected to Assets through MCP can now find and use most of its tools, such as generating, editing and organizing images and videos in brand kits, and they ask you first before deleting anything, moving a template in or out of a brand kit, or saving a teammate's draft into one.

## 2026-11-18

### Added

- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.

## 2026-11-09

### Improved

- Share controls use a consistent compact layout.

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

## 2026-10-30

### Fixed

- Export CSV on the audit log downloads the file instead of showing a Not found error.
- Folder counts reflect the selected tab's asset type.
- The move menu only shows folders an asset can move into.

## 2026-10-29

### Improved

- Sharing is one panel: invite people and your organization's agents from one field, see everyone with access in one list, and find Copy link and Send to at the bottom.

## 2026-10-22

### Improved

- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.

## 2026-10-21

### Added

- You can pin a shared chat just for yourself, or hide it from your list and undo that from the toast.

## 2026-10-19

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

## 2026-10-16

### Added

- Owned and shared chats appear in separate history sections, with each shared chat's owner shown as an avatar and a Copy link action on every chat.

## 2026-10-09

### Improved

- Chats open on their own URL so a conversation can be bookmarked or shared, and the chat home always starts blank.

## 2026-10-08

### Improved

- A new chat shows its heading and prompt immediately while existing chat history loads.

## 2026-10-06

### Fixed

- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.

## 2026-10-05

### Fixed

- Sign-in and signup pages now share the animated Agent-Native wave.

## 2026-10-02

### Improved

- Builder.io setup copy now clarifies account use and available credits.
- Owners and admins can save image generation keys for the whole organization, which is now the default.

## 2026-10-01

### Fixed

- A generation that was deleted is no longer checked over and over in the background

## 2026-09-29

### Improved

- Settings pages now share the account layout, with dated updates that load in batches.

### Fixed

- Chat prompts clear immediately while the assistant thinks.
- Chat stays ready for your next draft while a message is being sent.
- Sent chat prompts clear immediately, while reply progress appears in the conversation.

## 2026-09-28

### Improved

- The app canvas now meets the right chat sidebar without a dark seam or rounded corner.
- Settings now opens in the new layout, with Account, Connections, Agent, Organization, and app sections.
- Create starter prompts now appear below the composer.

## 2026-09-27

### Improved

- Assets chat now opens with a centered composer and starter prompts.
- Reference actions use clearer, shorter labels.
- Show generated image variations with save, reference, and refine actions in chat
- The Create chat home keeps suggested prompts above the composer in a centered layout.

## 2026-09-26

### Improved

- Assets prompts for storage only when you choose to upload files.
- Loading screens now reflect the app's home layout.

### Fixed

- Dismissing storage setup now cancels queued uploads.

### Changed

- The app entry now opens the shared sign-in and sign-up screen instead of a separate marketing page.

## 2026-09-25

### Improved

- Image generation uses the provider your organization picks for it, then falls back to Builder.io
- In the new Settings, generation setup and storage are on Assets › General, and generation emails are on Assets › Notifications.
- Settings now opens from your name at the bottom of the sidebar, or with ⌘,.
- Brand-kit and template uploads show how to connect file storage when it is not configured
- Public asset library links show their title and description in previews.

### Fixed

- Reference-image uploads stay disabled until object storage is connected.
- Public previews no longer show archived asset library details

## 2026-09-24

### Added

- Builder-connected workspaces can generate brand-safe images and videos in Assets.

### Fixed

- Video generation avoids duplicate Gemini jobs when a start response is lost
- Video generation runs recover after temporary provider or storage failures.

## 2026-09-23

### Fixed

- Stale image candidates stop showing as generating when their generation run is missing.

## 2026-09-01

### Improved

- Image generation returns compact results so multi-image runs stop hitting delegated result limits.
- You can now generate image and video drafts in a brand kit you only have view access to, from the app or from another agent. Saving a draft into the kit, uploading, and editing the kit still need edit access, and the drafts you generate stay yours to discard.

## 2026-08-26

### Added

- Templates are now their own surface and can be used across brand kits.

## 2026-08-22

### Fixed

- Fixed the Library page (and the /brand-kits, /libraries, and /picker links that redirect to it) getting stuck on a loading spinner instead of showing your folders and assets.

## 2026-08-11

### Improved

- Full-page chat composers stay at a focused 750px width.

### Fixed

- Chrome no longer offers to install Assets as a desktop app.

## 2026-08-10

### Improved

- Full-page chat now uses the available width up to 1000px for more comfortable prompts and responses.

## 2026-08-05

### Added

- Brand kits can import a website's hydrated visual language and reuse it in generated imagery.

### Fixed

- Generated images now hand off embeddable previews to other workspace apps.

## 2026-08-01

### Added

- Get an email when a generation you started finishes or fails, with a new toggle in Settings

## 2026-07-31

### Improved

- The Agent-Native logo stays visible when the sidebar is collapsed and toggles the sidebar when clicked.

## 2026-07-29

### Improved

- Chat history now closes smoothly and stays ready when you return to Ask.
- Chat history stays visible when you return to the workspace.
- Sidebar footers now keep Feedback, Search, and Collapse together without a separate language shortcut.

## 2026-07-25

### Improved

- App branding now uses the product name without the Agent-Native prefix.
- Settings navigation now keeps Manage agent as a dedicated linked destination at the bottom.

## 2026-07-24

### Improved

- Secondary controls and dashboard surfaces now use quieter borderless styling.
- Sidebar utility controls now follow a consistent footer order.

## 2026-07-23

### Improved

- Create and chat surfaces are better centered, with quieter chat history and a left-aligned New chat action.
- Drafts preview panel now fills the full width with a large preview area; save, add to references, and dismiss actions moved to the candidates header for all brand kits
- New chat is aligned consistently with the rest of the Assets sidebar.

### Fixed

- Assets image generation now recovers after a completed tool run.

## 2026-07-22

### Improved

- Manage agent navigation now uses the connected-nodes icon.
- Recent chats now expand from a compact five-item list with New chat anchored at the bottom.

### Fixed

- Full-page chat keeps the active conversation when moving to and from the sidebar.

## 2026-07-21

### Improved

- Unified asset preview: clicking an asset anywhere (create drafts, library, brand kits, generated candidates) now opens one side-panel preview with the image, a details panel, and next/previous navigation instead of a separate page

## 2026-07-17

### Added

- You can add exact, approved artifact versions to governed Creative Contexts for safe reuse.

### Improved

- Library now flags published assets with newer versions and lets you submit the update in place.

### Fixed

- The agent chat sidebar stays closed until you open it or start a chat handoff.

## 2026-07-16

### Added

- The Agent workspace now includes a creative-context Library while the existing Assets media Library stays unchanged.

## 2026-07-15

### Fixed

- Fixed top-level image picker selections returning to the composer

## 2026-07-13

### Added

- A full Agent page now brings context, files, connections, jobs, and external access together

### Improved

- Merged the Candidates panel into the Library as a Drafts tab that opens by default

### Fixed

- Assets keeps the right chat sidebar closed when the full-page chat is empty.
- Internal library links now support opening in a new tab.

## 2026-07-11

### Fixed

- Library and recent-draft loading failures now show a clear retry action instead of looking empty.

## 2026-07-09

### Added

- Import reference images into a brand kit directly from a URL - the agent can now ingest blog or web imagery as style, logo, or subject references.
- Presets now have a reference board: pin annotated photos (like your usual host) and mark per-event slots to fill when generating.

## 2026-07-08

### Improved

- Settings are cleaner and searchable, with a consistent navigation that jumps straight to any setting.

### Fixed

- Recent drafts keep comfortable side padding on the Create page.

## 2026-07-07

### Fixed

- Preset skeleton controls fit correctly on narrower edit pages.

## 2026-07-06

### Fixed

- Mobile layouts no longer stack a desktop header under the navigation bar.

## 2026-07-01

### Added

- Generation presets can now composite your brand's canonical logo onto every image made with them

### Improved

- Tagging a preset now briefs the agent on that preset's aesthetics and philosophy before it generates, for more on-brand results

## 2026-06-30

### Improved

- The Assets picker now supports a vertical embedded layout for sidebar workflows.

### Fixed

- Image generation no longer looks stuck while the provider is still creating and saving the asset.
- Tagging a @preset now reliably uses its aspect ratio and other saved settings instead of a guessed one

## 2026-06-29

### Improved

- Image generation can now render requested text and respect brand fonts

### Fixed

- Asset library and detail layouts now adapt cleanly when the agent sidebar narrows the app.
- Image generation requests have a longer hosted agent window, reducing timeouts for slow models and multi-image batches.

## 2026-06-28

### Improved

- Left sidebar collapse motion and footer controls now feel smoother and use less divider chrome.

## 2026-06-27

### Improved

- Improved mobile navigation chrome and sidebar drawer motion.

### Fixed

- Traditional Chinese copy now uses Taiwan terminology and clearer technical wording.

## 2026-06-25

### Fixed

- Create no longer shows agent settings in the main asset chat area after reconnecting AI.

## 2026-06-24

### Added

- Added a language picker and localized app chrome for supported languages.

### Improved

- Settings now link directly to Agent settings for model, API key, automation, and voice preferences.

## 2026-06-23

### Added

- Pick your image-generation model right from the chat model menu — it's shown alongside the chat model so it's clear which is which.

### Fixed

- Chat dates in the sidebar no longer wrap onto two lines.
- Clicking image, video, or refine on the start screen now drops a starter prompt into the composer instead of doing nothing.

For the full list of updates, see the [changelog folder](./changelog/).
