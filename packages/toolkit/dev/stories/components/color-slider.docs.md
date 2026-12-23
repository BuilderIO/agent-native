ColorSlider is a one-thumb track for a color channel. A hue track runs 0 to 360 over the spectrum; an alpha track runs 0 to 100 over the transparency grid toward `color`. It is Base UI's Slider, so it keeps its keyboard and pointer behavior: arrows step by one, Page Up and Page Down by ten.

`label` names the thumb. `onValueChange` reports `preview` while dragging and `commit` when a drag ends or a key is pressed.

```tsx
import { ColorSlider } from "@agent-native/toolkit/ui/base-ui/color-slider";
import { useState } from "react";

export function ColorSliderExample() {
  const [hue, setHue] = useState(211);
  return (
    <>
      <ColorSlider
        channel="hue"
        label="Hue"
        value={hue}
        onValueChange={setHue}
      />
      <ColorSlider
        channel="alpha"
        label="Opacity"
        color="#0a6bd6"
        defaultValue={100}
      />
    </>
  );
}
```
