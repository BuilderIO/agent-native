# AgentKit conversation

AgentKit is a reading and writing surface for continuing an agent's work. Default to a single conversation lane with steady edges and a quieter footer. The title, transcript, and composer share the lane. Host navigation stays outside it.

- Conversation text uses the system sans family, default foreground, and a 14px reading size with room between lines. Headings, links, and lists create structure within replies. A participant label remains available to screen readers at each message.
- The canvas uses the host's canvas role. Replies sit directly on it. The user's message uses a low-contrast neutral surface and a panel radius, with a visible focus-color edge while being edited. Use space to distinguish turns.
- The raised composer sits on the same lane and takes a focus edge when active. It stays usable at narrow widths and lets the transcript scroll independently. The centered empty state places the opening prompt over the composer and keeps suggestions subordinate.
- Finished work is available in its disclosure. Message actions remain visible on the latest reply and reveal on pointer hover or keyboard focus on earlier messages. Controls retain their accessible names and keyboard focus during retries, edits, and disclosures.
- Use the same semantic roles in light and dark appearances. Use warning callouts for retryable interruptions, preserve transcript context while recovering, and keep color paired with an icon or explicit label.
- Guided questions share the composer's raised surface. Answer rows distinguish selection with a check and keyboard focus with an outline. Keep response controls and step actions aligned at 32px, and use 40px answer rows in narrow or touch layouts. Put the field and dictation above the actions when the lane narrows. Submitted questions and answers stay together in the user's message as a definition list.
