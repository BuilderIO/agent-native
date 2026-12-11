ImagePanel is the drop zone of an image fill: a dashed frame with an Upload image button, an optional Make an image button, and drag and drop. A hidden file input backs the button, and only files that match `accept` reach `onFiles`.

`onUploadClick` runs before the picker opens; call `event.preventDefault()` to start your own flow, such as a storage setup prompt. `loading` shows a spinner on Upload image and ignores drops. `src` fills the panel behind the buttons, shaped by `fit`. Names come from `labels`.

```tsx
import { ImagePanel } from "@agent-native/toolkit/ui/base-ui/image-panel";

export function ImagePanelExample({
  upload,
  openImageAgent,
}: {
  upload: (file: File) => void;
  openImageAgent: () => void;
}) {
  return (
    <ImagePanel
      onFiles={([file]) => {
        if (file) upload(file);
      }}
      onMake={openImageAgent}
    />
  );
}
```
