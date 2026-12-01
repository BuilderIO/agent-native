---
"@agent-native/core": patch
---

Block attributes written as multi-line template literals keep their indentation. remark-mdx drops up to two leading spaces from every line after the first inside a JSX expression, so code samples in `<CodeTabs>` and `<TabsBlock>` lost their nesting; the new `restoreMdxExpressionSource(tree, source)` in `@agent-native/core/blocks/server` reads those lines back from the source, and the docs site, Content and Plan now call it after parsing.
