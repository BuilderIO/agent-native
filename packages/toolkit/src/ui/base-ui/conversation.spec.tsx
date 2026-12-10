import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  Conversation,
  ConversationGreeting,
  ConversationMessage,
  ConversationMessageBody,
  ConversationTitle,
} from "./conversation.js";

describe("Conversation", () => {
  it("preserves host attributes while marking the participant and editing state", () => {
    const html = renderToStaticMarkup(
      <Conversation aria-label="Release review">
        <ConversationTitle>Release review</ConversationTitle>
        <ConversationMessage author="user" aria-label="You" editing>
          <ConversationMessageBody>
            Summarize these notes.
          </ConversationMessageBody>
        </ConversationMessage>
        <ConversationMessage
          author="assistant"
          aria-label="Assistant"
          aria-busy
        >
          <ConversationMessageBody>
            A few issues need review.
          </ConversationMessageBody>
        </ConversationMessage>
      </Conversation>,
    );

    expect(html).toContain(
      '<section class="conversation" aria-label="Release review">',
    );
    expect(html).toContain(
      '<div class="conversation-title">Release review</div>',
    );
    expect(html).toContain(
      'data-role="user" data-editing="true" aria-label="You"',
    );
    expect(html).toContain(
      'data-role="assistant" aria-label="Assistant" aria-busy="true"',
    );
    expect(html.match(/class="conversation-message-body"/g)).toHaveLength(2);
  });

  it("renders the visible greeting as text in a new conversation", () => {
    expect(
      renderToStaticMarkup(
        <ConversationGreeting>How can I help?</ConversationGreeting>,
      ),
    ).toBe('<p class="conversation-greeting">How can I help?</p>');
  });
});
