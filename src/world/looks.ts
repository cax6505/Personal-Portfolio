import { Color } from "three";

/** The lake at four hours of the day. The renderer interpolates every value as you scroll between them. */
export interface Look {
  zenith: Color;
  mid: Color;
  horizon: Color;
  sun: Color;
  /** Degrees left/right of where the camera is looking. */
  sunAz: number;
  sunEl: number;
  sunSize: number;
  sunPow: number;
  cloud: Color;
  cloudAmt: number;
  stars: number;
  fogD: number;
  ridge: Color;
  ridgeLit: Color;
  deep: Color;
  letter: Color;
  letterSide: Color;
  reed: Color;
  mist: Color;
  mistAmt: number;
  spark: Color;
  sparkAmt: number;
  ambient: number;
  key: number;
  bloom: number;
}

const c = (hex: string) => new Color(hex);

/** Where each lake stop stands on the shore, in steps of 45 degrees. */
export const LAKE_ANGLES = [0, 5, 6, 7];

export const LOOKS: Look[] = [
  // 0. Intro, 5:10 pm. Low gold light through haze.
  {
    zenith: c("#1f6d96"), mid: c("#76b3c4"), horizon: c("#efd2b4"), sun: c("#ffdca0"),
    sunAz: 24, sunEl: 15, sunSize: 0.034, sunPow: 1.0, cloud: c("#fff1d6"), cloudAmt: 0.5, stars: 0,
    fogD: 0.0019, ridge: c("#1d6650"), ridgeLit: c("#dcb56a"), deep: c("#07343c"),
    letter: c("#fff4de"), letterSide: c("#e2602f"), reed: c("#5b5a2c"), mist: c("#ffe9c4"), mistAmt: 0.32,
    spark: c("#fff0c4"), sparkAmt: 0.5, ambient: 0.75, key: 1.5, bloom: 0.22,
  },
  // 1. Toolkit, 6:50 pm. Lanterns out.
  {
    zenith: c("#0c1430"), mid: c("#26375f"), horizon: c("#b5686a"), sun: c("#ff9a62"),
    sunAz: 30, sunEl: -3, sunSize: 0.0, sunPow: 0.55, cloud: c("#7d5672"), cloudAmt: 0.45, stars: 0.6,
    fogD: 0.0055, ridge: c("#10172f"), ridgeLit: c("#6d4a5c"), deep: c("#080f25"),
    letter: c("#ffb566"), letterSide: c("#7c3425"), reed: c("#141427"), mist: c("#a86a70"), mistAmt: 0.32,
    spark: c("#ffb35c"), sparkAmt: 1, ambient: 0.7, key: 0.7, bloom: 0.5,
  },
  // 2. About, 5:30 am. Everything quiet, everything fog.
  {
    zenith: c("#a9bcc0"), mid: c("#c6d2d0"), horizon: c("#e4e6de"), sun: c("#fff4e2"),
    sunAz: 23, sunEl: 11, sunSize: 0.035, sunPow: 0.35, cloud: c("#eef1ec"), cloudAmt: 0.5, stars: 0,
    fogD: 0.017, ridge: c("#5d7a80"), ridgeLit: c("#a9b9b5"), deep: c("#7f979b"),
    letter: c("#26464d"), letterSide: c("#7f979b"), reed: c("#4d6266"), mist: c("#f1f3ee"), mistAmt: 0.9,
    spark: c("#ffffff"), sparkAmt: 0.15, ambient: 0.95, key: 0.5, bloom: 0.1,
  },
  // 3. Contact, 8:00 am. A fresh, clear morning.
  {
    zenith: c("#1f7f9e"), mid: c("#7cc4c0"), horizon: c("#f0e2c6"), sun: c("#ffeec4"),
    sunAz: -22, sunEl: 12.5, sunSize: 0.04, sunPow: 0.95, cloud: c("#fff8ea"), cloudAmt: 0.5, stars: 0,
    fogD: 0.0021, ridge: c("#1c6652"), ridgeLit: c("#d8bd72"), deep: c("#0b4b57"),
    letter: c("#fff3d9"), letterSide: c("#e2602f"), reed: c("#4d6a35"), mist: c("#fff3dc"), mistAmt: 0.35,
    spark: c("#fff6dc"), sparkAmt: 0.35, ambient: 0.85, key: 1.4, bloom: 0.15,
  },
];

export function makeLook(): Look {
  const src = LOOKS[0];
  const out = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(src)) out[k] = v instanceof Color ? v.clone() : v;
  return out as unknown as Look;
}

export function lerpLook(out: Look, a: Look, b: Look, t: number) {
  const o = out as unknown as Record<string, Color | number>;
  const A = a as unknown as Record<string, Color | number>;
  const B = b as unknown as Record<string, Color | number>;
  for (const k in A) {
    const va = A[k];
    if (typeof va === "number") o[k] = va + ((B[k] as number) - va) * t;
    else (o[k] as Color).lerpColors(va, B[k] as Color, t);
  }
}
