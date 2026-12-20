This example renders the Design editor’s actual Position and Layout sections. Select [Compact](?path=/story/patterns-studio-inspector--compact), [Default](?path=/story/patterns-studio-inspector--default) or [Wide](?path=/story/patterns-studio-inspector--wide) to check the same selection at 240, 280 and 320 px.

At 280 px, [Studio Position](https://www.figma.com/design/oJQ7t9q4e8oHzLZKuki7k1/AN-Studio?node-id=5508-11169) places three 80 px controls at 16, 104 and 192 px. [Studio Layout](https://www.figma.com/design/oJQ7t9q4e8oHzLZKuki7k1/AN-Studio?node-id=5508-11410) places two 104 px controls at 16 and 128 px and centers the lock at 256 px. The fields are 24 px high with 8 px gaps.

The editor extends the size columns to Min and Max. Each label gets 44 px. Below a field width of 104 px the chevron disappears to make room for four digits. Click the value to open the same menu.

The Storybook play checks and the editor test measure the rendered grid independently of its CSS. Review intentional grid changes against the Studio frames before updating the measurements in `inspector-geometry.ts`.
