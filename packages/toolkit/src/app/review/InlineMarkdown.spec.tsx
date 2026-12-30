// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InlineMarkdown } from "./InlineMarkdown.js";

describe("InlineMarkdown", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("renders inline formatting and safe links", () => {
    act(() => {
      root.render(
        <InlineMarkdown
          content={
            "**bold** *italic* ~~removed~~ `code` [docs](https://example.com) and www.example.org/help."
          }
        />,
      );
    });

    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("em")?.textContent).toBe("italic");
    expect(container.querySelector("del")?.textContent).toBe("removed");
    expect(container.querySelector("code")?.textContent).toBe("code");

    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute("href")).toBe("https://example.com");
    expect(links[1]?.getAttribute("href")).toBe("https://www.example.org/help");
    expect(links[0]?.target).toBe("_blank");
    expect(links[0]?.rel).toBe("noopener noreferrer");
  });

  it("lets the app route safe links without exposing unsafe URLs to its renderer", () => {
    const renderLink = vi.fn((href, children, className) => (
      <a href={href} className={className}>
        {children}
      </a>
    ));
    act(() =>
      root.render(
        <InlineMarkdown
          content="[proposal](/page/page-1?suggestion=s-1) [unsafe](javascript:alert)"
          renderLink={renderLink}
        />,
      ),
    );
    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("/page/page-1?suggestion=s-1");
    expect(link?.hasAttribute("target")).toBe(false);
    expect(renderLink).toHaveBeenCalledTimes(1);
  });

  it("keeps the elements it drew when it draws again, with its newest props and words", () => {
    const draw = (version: string, content: string) => {
      act(() =>
        root.render(
          <InlineMarkdown
            content={content}
            renderLists
            codeClassName={version}
            protectedSpans={[{ source: "@Taylor", label: "@Taylor" }]}
            renderLink={(href, children) => (
              <a href={`${href}?${version}`}>{children}</a>
            )}
            renderProtectedSpan={(_span, children) => (
              <mark title={version}>{children}</mark>
            )}
          />,
        ),
      );
      return [...container.querySelectorAll("p, a, code, mark, ul, ol, li")];
    };
    const comment =
      "Ask @Taylor about [docs](https://example.com) and `code`\n\n- one\n\n1. two";
    const first = draw("first", comment);
    const second = draw("second", comment);

    expect(first.map((element) => element.localName)).toEqual([
      "p",
      "mark",
      "a",
      "code",
      "ul",
      "li",
      "ol",
      "li",
    ]);
    expect(second).toHaveLength(first.length);
    second.forEach((element, index) => expect(element).toBe(first[index]));
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "https://example.com?second",
    );
    expect(container.querySelector("mark")?.title).toBe("second");
    expect(container.querySelector("code")?.className).toContain("second");

    draw("third", comment.replace("docs", "notes").replace("two", "three"));
    expect(container.querySelector("a")?.textContent).toBe("notes");
    expect(container.querySelector("ol")?.textContent).toBe("three");
  });

  it("renders lists only when a block surface opts in", () => {
    act(() => {
      root.render(
        <InlineMarkdown
          content={
            "# Heading\n\n1. first item\n2. second item\n\n- bullet item\n\n> quoted text"
          }
        />,
      );
    });

    expect(container.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(container.querySelector("ul, ol")).toBeNull();
    expect(container.querySelector("blockquote")).toBeNull();
    expect(container.textContent).toContain("Heading");
    expect(container.textContent).toContain("first item");

    act(() => {
      root.render(
        <InlineMarkdown
          renderLists
          content={
            "# Heading\n\n1. first item\n2. second item\n\n- bullet item\n\n> quoted text"
          }
        />,
      );
    });

    expect(container.querySelector("ol")?.className).toContain("list-decimal");
    expect(container.querySelector("ul")?.className).toContain("list-disc");
    expect(container.querySelector("blockquote")?.textContent?.trim()).toBe(
      "quoted text",
    );
    expect(container.querySelector("h1, h2, h3, h4, h5, h6")).toBeNull();
    expect(container.querySelector("p.font-semibold")?.textContent).toBe(
      "Heading",
    );

    act(() => {
      root.render(
        <InlineMarkdown
          renderLists
          content={"5. fifth\n6. sixth\n\n```\nconst x = 1;\n```"}
        />,
      );
    });

    expect(container.querySelector("ol")?.getAttribute("start")).toBe("5");
    expect(container.querySelector("pre > code")?.textContent).toBe(
      "const x = 1;\n",
    );

    act(() => {
      root.render(
        <InlineMarkdown
          inline
          renderLists
          content={"1. first item\n2. second item\n\n**still inline**"}
        />,
      );
    });

    expect(container.querySelector("ul, ol")).toBeNull();
    expect(container.querySelector("strong")?.textContent).toBe("still inline");
  });

  it("does not render raw HTML or unsafe links", () => {
    act(() => {
      root.render(
        <InlineMarkdown
          content={"<script>alert(1)</script>\n\n[unsafe](javascript:alert(1))"}
        />,
      );
    });

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("unsafe");
  });

  it("keeps protected inline spans intact while rendering surrounding Markdown", () => {
    act(() => {
      root.render(
        <InlineMarkdown
          content="**Before** @Taylor *after*"
          inline
          protectedSpans={[
            {
              source: "@Taylor",
              label: "@Taylor",
            },
          ]}
          renderProtectedSpan={(span, children) => (
            <mark data-protected={span.label}>{children}</mark>
          )}
        />,
      );
    });

    expect(container.querySelector("strong")?.textContent).toBe("Before");
    expect(container.querySelector("mark")?.textContent).toBe("@Taylor");
    expect(container.querySelector("em")?.textContent).toBe("after");
    expect(container.querySelector("p")).toBeNull();
  });

  it("protects overlapping spans once each, at their own occurrences", () => {
    const content = "@Sam Lee and @Sam, not @Sam here";
    act(() => {
      root.render(
        <InlineMarkdown
          content={content}
          inline
          protectedSpans={[
            { source: "@Sam", label: "@Sam", at: content.indexOf("@Sam,") },
            { source: "@Sam Lee", label: "@Sam Lee" },
          ]}
          renderProtectedSpan={(span, children) => (
            <mark data-protected={span.label}>{children}</mark>
          )}
        />,
      );
    });

    expect(
      [...container.querySelectorAll("mark")].map((mark) => mark.textContent),
    ).toEqual(["@Sam Lee", "@Sam"]);
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toBe(content);
  });

  it("shows a protected span's own text inside code", () => {
    act(() => {
      root.render(
        <InlineMarkdown
          renderLists
          content={"`@[Sam]` and\n\n```\nping @[Sam]\n```"}
          protectedSpans={[{ source: "@[Sam]", label: "@Sam [x]" }]}
          renderProtectedSpan={(span) => <mark>{span.label}</mark>}
        />,
      );
    });

    const codes = [...container.querySelectorAll("code")].map(
      (code) => code.textContent,
    );
    expect(codes).toEqual(["@[Sam]", "ping @[Sam]\n"]);
    expect(container.textContent).not.toContain("inline-markdown-protected");
  });
});
