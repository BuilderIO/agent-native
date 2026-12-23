# Comparing two pictures in Immich

We exercised the [optional Compare details mod](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/immich/compare-details/mod.js) in a simulated photo viewer on December 20, 2026. We ran the unchanged script against synthetic elements in jsdom. We used no photo library, server or personal media.

1. In the Photos grid, select two distinct still pictures. The menu offered Compare details, including when the first selected tile had scrolled out of the grid. The option stayed hidden for zero, one or three selections, a duplicated ID, or a still paired with a tile displaying video duration.
2. Choose Compare details. The script requested a preview for each picture. We supplied two 800 × 600 image sizes and 400 × 300 panes. Scrolling at the center enlarged both by the same factor. A drag of 35 pixels right and 27 down moved both by those amounts.
3. Click the second pane. The active picture changed and the query string stayed intact. Double-clicking the first pane restored both images to their fitted positions. Returning to the grid removed the comparison.

We simulated navigation, pointer capture, image decoding and pane sizes. We checked the requested URLs, active states and CSS transforms. We did not test real file loading, image quality, server behavior, favorite changes or performance.
