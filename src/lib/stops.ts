/**
 * The eight stops around the lake. Order matters: the index is the scene index
 * in src/world. `ink` colours the header over the sky, `deep` tints the water
 * behind the copy.
 */
export interface Stop {
  id: string;
  label: string;
  minutes: number; // minutes since midnight on the first day
  ink: string;
  copyInk: string;
  deep: string;
  accent: string;
  sky: string;
}

export const STOPS: Stop[] = [
  { id: "top", label: "Start", minutes: 17 * 60 + 10, ink: "#08303a", copyInk: "#fff3dc", deep: "#062a31", accent: "#ffcf87", sky: "linear-gradient(#2f7f98, #8fc0b8 45%, #fccf8f 70%, #07343c 71%)" },
  { id: "draftforge", label: "DraftForge", minutes: 19 * 60 + 30, ink: "#fff0d6", copyInk: "#fff0d6", deep: "#160d28", accent: "#ffd75e", sky: "linear-gradient(#101a3c, #3a3a78 45%, #ee7f45 70%, #0a1230 71%)" },
  { id: "modelroute", label: "ModelRoute", minutes: 26 * 60, ink: "#e2f4f2", copyInk: "#e2f4f2", deep: "#010813", accent: "#8fe9dc", sky: "linear-gradient(#02050f, #04122a 45%, #124a5a 70%, #020a17 71%)" },
  { id: "predictive-sales", label: "Predictive Sales", minutes: 30 * 60 + 10, ink: "#35131c", copyInk: "#fff0da", deep: "#2a1218", accent: "#ffc46b", sky: "linear-gradient(#4f8ea8, #e3b594 45%, #ff9f4f 70%, #3a2d33 71%)" },
  { id: "savespace", label: "SaveSpace", minutes: 35 * 60, ink: "#03243d", copyInk: "#ffffff", deep: "#03304c", accent: "#ffd9c9", sky: "linear-gradient(#1b63b8, #64aee0 45%, #c4e6ee 70%, #06476b 71%)" },
  { id: "toolkit", label: "Toolkit", minutes: 42 * 60 + 50, ink: "#ffe4c4", copyInk: "#ffe4c4", deep: "#0b0d20", accent: "#ffb566", sky: "linear-gradient(#0c1430, #26375f 45%, #b5686a 70%, #080f25 71%)" },
  { id: "about", label: "About", minutes: 53 * 60 + 30, ink: "#16343b", copyInk: "#16343b", deep: "#b4c4c4", accent: "#b3260f", sky: "linear-gradient(#a9bcc0, #e4e6de 70%, #7f979b 71%)" },
  { id: "contact", label: "Contact", minutes: 56 * 60, ink: "#06303a", copyInk: "#fff6e2", deep: "#06333d", accent: "#ffd9a8", sky: "linear-gradient(#1f7f9e, #7cc4c0 45%, #fbdcae 70%, #0b4b57 71%)" },
];

export function clockAt(p: number) {
  const i = Math.min(Math.floor(p), STOPS.length - 1);
  const j = Math.min(i + 1, STOPS.length - 1);
  // Rounded to five minutes: a clock you glance at, not a stopwatch.
  const m = Math.round((STOPS[i].minutes + (STOPS[j].minutes - STOPS[i].minutes) * (p - i)) / 5) * 5;
  const h24 = Math.floor(m / 60) % 24;
  return `${h24 % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h24 < 12 ? "am" : "pm"}`;
}
