import { Color } from "three";

/**
 * One full day at the lake. Each stop on the home page has its own hour, and
 * the renderer interpolates every value below as you scroll between them.
 */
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

export const LOOKS: Look[] = [
  // 0. Intro, 5:10 pm. Low gold light through haze.
  {
    zenith: c("#2f7f98"), mid: c("#8fc0b8"), horizon: c("#fccf8f"), sun: c("#ffe2a6"),
    sunAz: 9, sunEl: 13, sunSize: 0.05, sunPow: 1.25, cloud: c("#fff1d6"), cloudAmt: 0.5, stars: 0,
    fogD: 0.0052, ridge: c("#1b4a55"), ridgeLit: c("#e8a765"), deep: c("#07343c"),
    letter: c("#0d3b40"), letterSide: c("#d98f4e"), reed: c("#5b5a2c"), mist: c("#ffe9c4"), mistAmt: 0.5,
    spark: c("#fff0c4"), sparkAmt: 0.5, ambient: 0.75, key: 1.5, bloom: 0.22,
  },
  // 1. DraftForge, 7:30 pm. Dusk, floodlights on.
  {
    zenith: c("#101a3c"), mid: c("#3a3a78"), horizon: c("#ee7f45"), sun: c("#ff7a3c"),
    sunAz: -32, sunEl: 1.5, sunSize: 0.03, sunPow: 1.0, cloud: c("#b9577c"), cloudAmt: 0.46, stars: 0.35,
    fogD: 0.0045, ridge: c("#161c3d"), ridgeLit: c("#b0574f"), deep: c("#0a1230"),
    letter: c("#ffd75e"), letterSide: c("#a34a2e"), reed: c("#1d1b2e"), mist: c("#d98a78"), mistAmt: 0.3,
    spark: c("#ffe7b0"), sparkAmt: 0.55, ambient: 0.75, key: 1.3, bloom: 0.42,
  },
  // 2. ModelRoute, 2:00 am. Clear night, moon.
  {
    zenith: c("#02050f"), mid: c("#04122a"), horizon: c("#124a5a"), sun: c("#cfe6ff"),
    sunAz: 21, sunEl: 13.5, sunSize: 0.022, sunPow: 0.16, cloud: c("#0c2233"), cloudAmt: 0.4, stars: 1,
    fogD: 0.0048, ridge: c("#04101f"), ridgeLit: c("#2b6272"), deep: c("#020a17"),
    letter: c("#d9f1ee"), letterSide: c("#1f5a66"), reed: c("#06131c"), mist: c("#2d6b78"), mistAmt: 0.28,
    spark: c("#b9f2ff"), sparkAmt: 0.35, ambient: 0.75, key: 2.4, bloom: 0.55,
  },
  // 3. Predictive Sales, 6:10 am. Sunrise straight into the lens.
  {
    zenith: c("#4f8ea8"), mid: c("#e3b594"), horizon: c("#ff9f4f"), sun: c("#ffcf7d"),
    sunAz: 17, sunEl: 7, sunSize: 0.06, sunPow: 1.55, cloud: c("#ffdcae"), cloudAmt: 0.46, stars: 0,
    fogD: 0.0062, ridge: c("#5b3f45"), ridgeLit: c("#ffa45c"), deep: c("#3a2d33"),
    letter: c("#3a1620"), letterSide: c("#f07f3c"), reed: c("#4b2f1f"), mist: c("#ffd9a0"), mistAmt: 0.45,
    spark: c("#ffd27a"), sparkAmt: 0.8, ambient: 0.8, key: 1.6, bloom: 0.34,
  },
  // 4. SaveSpace, 11:00 am. High blue noon.
  {
    zenith: c("#1b63b8"), mid: c("#64aee0"), horizon: c("#c4e6ee"), sun: c("#fff6e0"),
    sunAz: -48, sunEl: 40, sunSize: 0.03, sunPow: 0.75, cloud: c("#ffffff"), cloudAmt: 0.55, stars: 0,
    fogD: 0.0042, ridge: c("#1d4c46"), ridgeLit: c("#9fb884"), deep: c("#06476b"),
    letter: c("#fff7e8"), letterSide: c("#ee4a23"), reed: c("#3f6b2e"), mist: c("#ffffff"), mistAmt: 0.16,
    spark: c("#ffffff"), sparkAmt: 0.22, ambient: 0.95, key: 1.45, bloom: 0.12,
  },
  // 5. Toolkit, 6:50 pm. Lanterns out.
  {
    zenith: c("#0c1430"), mid: c("#26375f"), horizon: c("#b5686a"), sun: c("#ff9a62"),
    sunAz: 30, sunEl: -3, sunSize: 0.0, sunPow: 0.55, cloud: c("#7d5672"), cloudAmt: 0.45, stars: 0.6,
    fogD: 0.0055, ridge: c("#10172f"), ridgeLit: c("#6d4a5c"), deep: c("#080f25"),
    letter: c("#ffb566"), letterSide: c("#7c3425"), reed: c("#141427"), mist: c("#a86a70"), mistAmt: 0.32,
    spark: c("#ffb35c"), sparkAmt: 1, ambient: 0.7, key: 0.7, bloom: 0.5,
  },
  // 6. About, 5:30 am. Everything quiet, everything fog.
  {
    zenith: c("#a9bcc0"), mid: c("#c6d2d0"), horizon: c("#e4e6de"), sun: c("#fff4e2"),
    sunAz: 23, sunEl: 11, sunSize: 0.035, sunPow: 0.35, cloud: c("#eef1ec"), cloudAmt: 0.5, stars: 0,
    fogD: 0.017, ridge: c("#5d7a80"), ridgeLit: c("#a9b9b5"), deep: c("#7f979b"),
    letter: c("#26464d"), letterSide: c("#7f979b"), reed: c("#4d6266"), mist: c("#f1f3ee"), mistAmt: 0.9,
    spark: c("#ffffff"), sparkAmt: 0.15, ambient: 0.95, key: 0.5, bloom: 0.1,
  },
  // 7. Contact, 8:00 am. A fresh, clear morning.
  {
    zenith: c("#1f7f9e"), mid: c("#7cc4c0"), horizon: c("#fbdcae"), sun: c("#ffeec4"),
    sunAz: -22, sunEl: 12.5, sunSize: 0.04, sunPow: 0.95, cloud: c("#fff8ea"), cloudAmt: 0.5, stars: 0,
    fogD: 0.005, ridge: c("#17515a"), ridgeLit: c("#dcb878"), deep: c("#0b4b57"),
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
