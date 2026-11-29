// Builds the animated profile header (assets/hero-*.svg) and README.md: node gen.mjs
// Needs fonttools (pip install fonttools brotli) and harfbuzz (brew install harfbuzz) to subset and measure the font.
// Story, on a loop: someone types the profile URL, the start lights count down while
// the page loads, then it introduces him one line at a time.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const W = 846, H = 440;
const themes = {
  dark: { bg: "#0b0b0b", field: "#161616", border: "#1f1f1f", ink: "#ededed", muted: "#8a8a8a", line: "#3a3a3a", off: "#2a2a2a" },
};
const red = "#e10600";
const url = "https://github.com/ShauryaProgram";
const name = "Shaurya Bhushan";
// One line at a time under the name, all about him.
// Each entry is shown on its own, one after another; an entry is wrapped by hand into rows.
const lines = [
  [
    "I am a first-year Computer Science student at the University of Toronto.",
    "I am curious about technology and enjoy learning new skills, solving",
    "problems, and growing through my studies.",
  ],
];
const flat = (l) => l.join(" ");
const place = "Toronto, Canada";
const links = [
  ["Website", "https://shauryabhushan.me"],
  ["Hugging Face", "https://huggingface.co/ShauryaBhushan"],
  ["LinkedIn", "https://www.linkedin.com/in/shaurya-bhushan"],
];

// Timeline in seconds; the whole story loops every C seconds.
const C = 19;
const enter = 0.7 + url.length * 0.055 + 0.35;
const lightsOut = enter + 0.2 + 4 * 0.25 + 0.5;
const T = {
  typeStart: 0.7,
  perChar: 0.055,
  enter,
  light: (k) => enter + 0.2 + k * 0.25,
  lightsOut,
  page: lightsOut + 0.1,
  line: (i) => lightsOut + 1.0 + i * 3.0,
  lineLen: 2.6,
  reset: C - 0.7,
};

// Font: subset to the characters used, and measure the URL so the caret can follow the typing.
const text = [url, "Hi, I’m", name, place, ...lines].join("");
const dir = mkdtempSync(join(tmpdir(), "font-"));
execFileSync("pyftsubset", ["fonts/SchibstedGrotesk.woff2", `--text=${text}`, "--flavor=woff2", `--output-file=${dir}/f.woff2`]);
const font = readFileSync(`${dir}/f.woff2`).toString("base64");
// Kerned advances from HarfBuzz (hb-shape), so the caret sits right after each typed letter.
execFileSync("python3", ["-c", `from fontTools.ttLib import TTFont;f=TTFont("fonts/SchibstedGrotesk.woff2");f.flavor=None;f.save("${dir}/f.ttf")`]);
const upem = Number(execFileSync("python3", ["-c", `from fontTools.ttLib import TTFont;print(TTFont("${dir}/f.ttf")["head"].unitsPerEm)`]).toString());
const adv = JSON.parse(execFileSync("hb-shape", ["--output-format=json", "--no-glyph-names", `${dir}/f.ttf`, url]).toString()).map((g) => g.ax / upem);

const pc = (s) => `${Math.max(0, Math.min(100, (s / C) * 100)).toFixed(2)}%`;
// Shown from a to b with a short fade (and a small rise) at each end.
const show = (name, a, b, rise = 0, fade = 0.35) =>
  `@keyframes ${name}{0%,${pc(a)}{opacity:0;transform:translateY(${rise}px)}${pc(a + fade)},${pc(b)}{opacity:1;transform:none}${pc(b + fade)},100%{opacity:0;transform:none}}.${name}{opacity:0;animation:${name} ${C}s infinite}`;
// On from a to b, no fade.
const snap = (name, a, b, prop = "opacity") =>
  `@keyframes ${name}{0%{${prop}:0}${pc(a)}{${prop}:1}${pc(b)},100%{${prop}:0}}.${name}{${prop}:0;animation:${name} ${C}s infinite steps(1,end)}`;

function hero(c) {
  let css = "";
  let body = `<rect x="5.5" y=".5" width="${W - 11}" height="${H - 1}" rx="12" fill="${c.bg}" stroke="${c.border}"/>`;

  // Window bar: three dots, an address field, and the URL typed one character at a time.
  body += [20, 34, 48].map((x) => `<circle cx="${x + 5}" cy="26" r="4.5" fill="${c.off}"/>`).join("");
  body += `<rect x="78" y="12" width="${W - 156}" height="28" rx="14" fill="${c.field}"/><path d="M5.5 52.5H${W - 5.5}" stroke="${c.border}"/>`;
  const x0 = 98, size = 14;
  let x = x0, chars = "";
  const caretKf = [];
  [...url].forEach((ch, i) => {
    const t = T.typeStart + i * T.perChar;
    css += snap(`c${i}`, t, T.reset, "fill-opacity");
    chars += `<tspan class="c${i}">${ch}</tspan>`;
    x += adv[i] * size;
    caretKf.push(`${pc(t)}{transform:translateX(${(x - x0).toFixed(1)}px)}`);
  });
  body += `<text x="${x0}" y="31" font-size="${size}" fill="${c.ink}">${chars}</text>`;
  css += `@keyframes caret{0%{transform:none}${caretKf.join("")}${pc(T.reset)},100%{transform:none}}.caret{animation:caret ${C}s infinite steps(1,end)}`;
  css += `@keyframes caretOn{0%{opacity:1}${pc(T.enter)},100%{opacity:0}}.caretOn{animation:caretOn ${C}s infinite steps(1,end)}` + `@keyframes blink{50%{opacity:0}}.blink{animation:blink 1s infinite steps(1,end)}`;
  body += `<g class="caret"><g class="caretOn"><rect class="blink" x="${x0 + 2}" y="19" width="1.5" height="16" fill="${c.ink}"/></g></g>`;

  // Loading: the five start lights come on one by one, then go out and the page appears.
  let lights = "";
  for (let k = 0; k < 5; k++) {
    const cx = W / 2 - 48 + k * 24;
    css += snap(`l${k}`, T.light(k), T.lightsOut);
    lights += `<circle cx="${cx}" cy="246" r="7" fill="${c.off}"/><circle class="l l${k}" cx="${cx}" cy="246" r="7" fill="${red}"/>`;
  }
  css += show("lights", T.enter, T.lightsOut, 0, 0.15);
  body += `<g class="lights">${lights}</g>`;

  // The page: a greeting and the name stay up; the lines under it change one at a time.
  css += show("page", T.page, T.reset - 0.35, 6);
  body +=
    `<g class="page">` +
    `<text x="48" y="150" font-size="16" fill="${c.muted}">Hi, I’m</text>` +
    `<svg x="${W - 88}" y="80" width="40" height="40" viewBox="389 357 480 480"><g fill="none" stroke="${c.ink}" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"><path id="logo" d="M766 435H580C560 435 545 440 530 452L470 507C420 553 450 636 525 636H670"/><use href="#logo" transform="rotate(180 629 588)"/></g></svg>` +
    `<text x="48" y="212" font-size="56" font-weight="500" letter-spacing="-1.6" fill="${c.ink}">${name}</text>` +
    `<text x="48" y="404" font-size="13.5" fill="${c.muted}">${place}</text>` +
    `</g>`;
  lines.forEach((l, i) => {
    const a = T.line(i), last = i === lines.length - 1;
    css += show(`s${i}`, a, last ? T.reset - 0.35 : a + T.lineLen, 6);
    body += `<text class="s${i}" font-size="19" fill="${c.muted}">${l.map((row, j) => `<tspan x="48" y="${262 + j * 28}">${row.replace(/&/g, "&amp;")}</tspan>`).join("")}</text>`;
  });

  // Reduced motion: the typed URL, the name and the first line, still.
  css += `@media (prefers-reduced-motion:reduce){*{animation:none!important}[class^=c]{fill-opacity:1}.page,.s0{opacity:1}}`;
  const label = `A browser window. Someone types ${url}, five red start lights count down while it loads, then it says: Hi, I’m ${name}. ${lines.map(flat).join(" ").replace(/&/g, "&amp;")} ${place}.`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><title>${name}</title>` +
    `<style>@font-face{font-family:S;font-weight:400 900;src:url(data:font/woff2;base64,${font}) format("woff2")}text{font-family:S,system-ui,sans-serif}${css}</style>` +
    body +
    `</svg>`
  );
}

// Dark only, like the website.
writeFileSync("assets/hero.svg", hero(themes.dark));
writeFileSync(
  "README.md",
  `<!-- Generated by gen.mjs. Edit that file, then run: node gen.mjs -->\n` +
    `<img src="assets/hero.svg" width="100%" alt="Hi, I’m ${name}. ${lines.map(flat).join(" ").replace(/&/g, "&amp;")}">\n\n` +
    `<p align="center">${links.map(([l, h]) => `<a href="${h}">${l}</a>`).join(" &nbsp;·&nbsp; ")}</p>\n\n` +
    readFileSync("about.md", "utf8"),
);
console.log("built README.md and 2 images");
