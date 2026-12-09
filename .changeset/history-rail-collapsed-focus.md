---
"@agent-native/toolkit": patch
---

A collapsed chat history rail section no longer keeps its rows in the keyboard tab order. The collapsed section now leaves the tab order and accessibility tree once its closing animation finishes, and the template sidebars mark the closed section inert right away, so keyboard and screen reader users cannot land on hidden chats (WCAG 2.4.3, 4.1.2).
