import { sea, foam } from "./palette.js";

export function Forecast() {
  const swell = 1.2;
  return (
    <section style={{ background: sea, color: foam, padding: 24 }}>
      <strong>NORTH PIER</strong>
      <h1>{swell.toFixed(1)} ft</h1>
      <div style={{ background: foam, height: 12, width: swell * 55 }} />
    </section>
  );
}
