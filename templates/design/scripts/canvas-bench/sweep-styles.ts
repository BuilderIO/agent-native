export const SWEEP_STYLES = {
  none: "",
  shadow: `
  .c { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); } /* guard:allow-raw-color — synthetic bench page */`,
  blur: `
  .c { filter: blur(4px); }`,
  gradient: `
  .s { background: radial-gradient(circle at 20% 20%, #ffd5a8, #a8c8ff 70%); } /* guard:allow-raw-color — synthetic bench page */
  .c { background: linear-gradient(135deg, #ff9a9e, #fad0c4 45%, #a1c4fd); } /* guard:allow-raw-color — synthetic bench page */`,
  radius: `
  .s { border: 2px solid #999; border-radius: 16px; } /* guard:allow-raw-color — synthetic bench page */
  .c { border: 2px solid #999; border-radius: 12px; } /* guard:allow-raw-color — synthetic bench page */`,
  all: `
  .s { background: radial-gradient(circle at 20% 20%, #ffd5a8, #a8c8ff 70%); border: 2px solid #999; border-radius: 16px; } /* guard:allow-raw-color — synthetic bench page */
  .c { background: linear-gradient(135deg, #ff9a9e, #fad0c4 45%, #a1c4fd); border: 2px solid #999; border-radius: 12px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); filter: blur(4px); } /* guard:allow-raw-color — synthetic bench page */`,
} as const;

export const isSweepStyle = (name: string): name is keyof typeof SWEEP_STYLES =>
  Object.prototype.hasOwnProperty.call(SWEEP_STYLES, name);
