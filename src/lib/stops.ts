/**
 * Every stop on the home page, in order. The index is the scene index in
 * src/world: stop 0 and the last three share the lake, and the rest each have
 * a set of their own (src/world/sets). `ink` colours the header over the scene,
 * `deep` tints the foot of the screen behind the copy.
 */
export interface Stop {
  id: string;
  label: string;
  ink: string;
  copyInk: string;
  deep: string;
  accent: string;
  /** Painted behind the page when there is no WebGL. */
  sky: string;
}

export const STOPS: Stop[] = [
  { id: "top", label: "Start", ink: "#0b2b38", copyInk: "#fff6e4", deep: "#0a2c33", accent: "#ffcf87", sky: "linear-gradient(#1f6d96, #76b3c4 45%, #f6c08a 70%, #07343c 71%)" },
  { id: "draftforge", label: "DraftForge", ink: "#fff3dc", copyInk: "#fff3dc", deep: "#0a0f08", accent: "#ffd02a", sky: "linear-gradient(#0b1024, #26314f 60%, #2f5a22 61%, #14300d)" },
  { id: "modelroute", label: "ModelRoute", ink: "#e6fbff", copyInk: "#e6fbff", deep: "#020a10", accent: "#7fe9f5", sky: "linear-gradient(#04101a, #0d3a4a 60%, #05141c 61%)" },
  { id: "halfspace", label: "HalfSpace", ink: "#efffd0", copyInk: "#f3f7e6", deep: "#0f0805", accent: "#d3ff35", sky: "linear-gradient(#0c1512, #1f6b45 60%, #2a120a 61%)" },
  { id: "malaria-cells", label: "Malaria Cells", ink: "#4a0638", copyInk: "#fff1f1", deep: "#3c0a2a", accent: "#ffb3c4", sky: "linear-gradient(#f1d3cf, #e6a4a8 60%, #a34a63 61%)" },
  { id: "predictive-sales", label: "Predictive Sales", ink: "#fff6e8", copyInk: "#fff4e2", deep: "#1c1310", accent: "#ffb52e", sky: "linear-gradient(#cfae9c, #d9631f 60%, #4a3a32 61%)" },
  { id: "savespace", label: "SaveSpace", ink: "#eef7ff", copyInk: "#f4faff", deep: "#0a1a2b", accent: "#ff9a78", sky: "linear-gradient(#10233a, #2d5a80 60%, #12283d 61%)" },
  { id: "more", label: "More work", ink: "#2b2019", copyInk: "#fff6e8", deep: "#1b130d", accent: "#ffb48f", sky: "linear-gradient(#e6dccb, #cfc2ad 60%, #7a6c5a 61%)" },
  { id: "toolkit", label: "Toolkit", ink: "#ffe4c4", copyInk: "#ffe4c4", deep: "#0b0d20", accent: "#ffb566", sky: "linear-gradient(#0c1430, #26375f 45%, #b5686a 70%, #080f25 71%)" },
  { id: "about", label: "About", ink: "#16343b", copyInk: "#16343b", deep: "#b4c4c4", accent: "#b3260f", sky: "linear-gradient(#a9bcc0, #e4e6de 70%, #7f979b 71%)" },
  { id: "contact", label: "Contact", ink: "#06303a", copyInk: "#fff6e2", deep: "#06333d", accent: "#ffd9a8", sky: "linear-gradient(#1f7f9e, #7cc4c0 45%, #fbdcae 70%, #0b4b57 71%)" },
];

export const stopIndex = (id: string) => STOPS.findIndex((s) => s.id === id);
