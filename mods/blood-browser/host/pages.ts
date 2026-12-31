export const pages = [
  {
    url: "blood://home",
    title: "Field Guide",
    heading: "The quiet coast",
    line: "Three stops on a walk from the headland to the harbor.",
    detail:
      "Look for a narrow path between two stands of pine. Beyond the gate, the whole bay comes into view.",
    sky: "#ffdca4",
    sun: "#ed674b",
    hill: "#957774",
    sea: "#387a7c",
    pine: "#143f41",
  },
  {
    url: "blood://garden",
    title: "Garden",
    heading: "Under the pines",
    line: "A sheltered grove grows above the fog line.",
    detail:
      "The first leaves to catch the sun are silver on the underside. Pick up a fallen one to see the veins.",
    sky: "#ece6b2",
    sun: "#f5a534",
    hill: "#93aa7b",
    sea: "#478675",
    pine: "#143e38",
  },
  {
    url: "blood://studio",
    title: "Studio",
    heading: "Print by the sea",
    line: "Inside the old boathouse, a printmaker mixes the colors of the bay.",
    detail:
      "The first pass lays down a pale sky. The last block prints the darkest ridges in a single sweep.",
    sky: "#f4c0a6",
    sun: "#fbf1c6",
    hill: "#bc6759",
    sea: "#97485c",
    pine: "#422c42",
  },
  {
    url: "blood://notes",
    title: "Notes",
    heading: "Last light",
    line: "At low tide, herons gather along the edge of the flats.",
    detail:
      "Six silhouettes lift from the water. For a moment, each one carries its reflection across the bay.",
    sky: "#bfcde5",
    sun: "#fff4c5",
    hill: "#7f88b0",
    sea: "#4d6490",
    pine: "#202d50",
  },
];
export const links = pages.map(({ url, title }) => ({ url, title }));
export function documentFor(index: number, width: number) {
  const p = pages[index],
    next = pages[(index + 1) % pages.length];
  const w = Math.min(width - 48, 920),
    h = Math.round(w * 0.37);
  const trees = Array.from({ length: 29 }, (_, i) => {
    const x = i * 35,
      y = x < 620 ? 220 + x * 0.23 : 365 - (x - 620) * 0.45,
      s = 0.25 + Math.cos(i * 2.35) * 0.19 + Math.abs(i - 14) * 0.04;
    return `<path transform="translate(${x} ${y}) scale(${s})" d="M-5 60V0H-31L-15 -24H-26L-10 -55H-18L0 -104L18 -55H10L26 -24H15L31 0H5V60Z"/>`;
  }).join("");
  return `<!doctype html><html><head><title>${p.title}</title><style>
 *{box-sizing:border-box}body{margin:0;background:#fbf8f0;color:#1d342f;font-family:sans-serif}
 main{margin:auto;width:${w}px;padding:28px 0 42px}nav{border-bottom:1px solid #c9c9ba;margin-bottom:24px;padding-bottom:12px}
 button{cursor:pointer;border:0;background:none;color:inherit;font:inherit;padding:8px ${w < 340 ? 4 : 10}px;font-size:14px}
 .current{font-weight:bold;border-bottom:2px solid #276764}
 strong{font-size:16px;letter-spacing:2px;display:${w < 580 ? "block" : "inline-block"};width:${w < 580 ? w : w - 350}px}
 h1{font:normal ${w < 540 ? 38 : 58}px Georgia,serif;letter-spacing:-1.5px;margin:12px 0 6px}
 p{font:18px/1.5 Georgia,serif;margin:0 0 18px}
 small{display:block;font:bold 12px sans-serif;color:#6c6454;letter-spacing:2px;margin-top:25px}
 #next,#read{font-size:15px;border:1px solid #23473d;padding:12px 20px;border-radius:24px;margin-right:10px}
 #next{background:#23473d;color:white}
 </style></head><body><main><nav><strong>FIELD GUIDE</strong>${pages.map((a, i) => `<button id="p${i}" class="${i === index ? "current" : ""}" onclick="document.title='${a.url}'">${a.title}</button>`).join("")}</nav>
 <svg width="${w}" height="${h}" viewBox="0 0 1000 370" xmlns="http://www.w3.org/2000/svg">
 <rect width="1000" height="370" fill="${p.sky}"/><circle cx="${660 - index * 90}" cy="116" r="79" fill="${p.sun}"/>
 <path fill="${p.hill}" d="M0 87L120 109L159 90L242 107L310 89L451 150L524 143L606 175L715 151L810 105L863 115L1000 63V370H0Z"/>
 <path fill="${p.sea}" d="M0 93L204 123L370 202L462 192L535 216L670 187L748 178L881 127L1000 106V370H0Z"/>
 <path fill="${p.sky}" d="M0 222H1000V236L598 244L777 251L433 273L831 279L746 293L1000 302V370H0Z"/>
 <path fill="${p.sea}" d="M0 185L217 201L497 259L273 264L798 320L1000 316V370H0Z"/>
 <g fill="${p.pine}"><path d="M0 210Q152 246 259 279T620 351L877 232L1000 182V370H0Z"/>${trees}</g>
 <path fill="none" stroke="${p.pine}" stroke-width="3" d="M332 56q10 0 15 8q5 -9 16 -10M380 72q8 0 11 6q5 -7 13 -8M307 36q8 0 11 6q5 -7 13 -8"/></svg>
 <small>WALK 01 &nbsp; / &nbsp; STOP 0${index + 1}</small>
 <h1>${p.heading}</h1><p>${p.line}</p>
 <button id="next" onclick="document.title='${next.url}'">${next.title} &nbsp; →</button><button id="read" onclick="const more=document.getElementById('detail');more.hidden=!more.hidden;this.textContent=more.hidden?'Read more':'Show less'">Read more</button>
 <p id="detail" style="margin-top:18px" hidden>${p.detail}</p></main></body></html>`;
}
