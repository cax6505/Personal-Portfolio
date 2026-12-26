import type { Metadata } from "next";

/** Everything the home page and case studies say about a project, in one place. */
export interface CaseStudy {
  slug: string;
  stop: number;
  title: string;
  /** One or two sentences for the home page. */
  blurb: string;
  /** Opening line of the case study. */
  lead: string;
  /** What the 3D monument is showing, and what its button does. */
  hint: string;
  action: string;
  tech: string[];
  figures: { value: string; label: string }[];
  repo: string;
  live?: string;
  sheet: { paper: string; ink: string; soft: string; line: string; accent: string; panel: string };
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: "ipl-auction-pro",
    stop: 1,
    title: "DraftForge",
    blurb: "A live multiplayer room for the IPL mega auction. Ten managers can bid on the same player at the same moment, and exactly one bid wins.",
    lead: "A real-time auction room for cricket fans, built so that ten people pressing Bid in the same instant can never break it.",
    hint: "Ten managers circle one player. A bid has to hold the lock before it can land.",
    action: "Send ten bids at once",
    tech: ["Next.js", "TypeScript", "Supabase", "PostgreSQL", "WebSockets", "Postgres CDC"],
    figures: [
      { value: "50+", label: "bids a second, per room" },
      { value: "<150 ms", label: "for every screen to catch up" },
      { value: "0", label: "budget race conditions" },
    ],
    repo: "https://github.com/cax6505/IPL-Auction-simulator",
    sheet: { paper: "#150f2b", ink: "#fbeed8", soft: "#b9acc4", line: "#382e52", accent: "#ffd75e", panel: "#1f1839" },
  },
  {
    slug: "modelroute",
    stop: 2,
    title: "ModelRoute",
    blurb: "A gateway that reads each prompt, sends it to the model that suits it best, and switches provider in under 50 ms when one goes down.",
    lead: "One API in front of many language models. It works out what a prompt needs, then picks the model on quality, speed or cost.",
    hint: "One prompt goes in. The router splits traffic between Groq, Gemini and Ollama.",
    action: "Take a provider down",
    tech: ["TypeScript", "Next.js 15", "PostgreSQL", "Upstash Redis", "Groq", "Gemini", "Ollama"],
    figures: [
      { value: "<0.4 ms", label: "to classify a prompt" },
      { value: "60%", label: "lower p95 latency" },
      { value: "35–45%", label: "lower token cost" },
    ],
    repo: "https://github.com/cax6505/ModelRoute",
    sheet: { paper: "#04111d", ink: "#e2f4f2", soft: "#8fb0b6", line: "#16323f", accent: "#7fe3d4", panel: "#0a1c2a" },
  },
  {
    slug: "predictive-sales-analytics",
    stop: 3,
    title: "Predictive Sales",
    blurb: "A machine learning pipeline that looks for the 3% of customers who will buy again within 180 days, without letting the future leak into training.",
    lead: "Most customers never come back. This pipeline ranks the ones who might, and is honest about how hard that is.",
    hint: "It really is a random forest. Three leaves in every hundred are gold.",
    action: "Find the 3%",
    tech: ["Python", "scikit-learn", "Random Forest", "TF-IDF", "Pandas", "YAML"],
    figures: [
      { value: "1.57×", label: "precision over random, top 10%" },
      { value: "97 : 3", label: "class imbalance" },
      { value: "180", label: "day forecast window" },
    ],
    repo: "https://github.com/cax6505/Predictive-Sales-Analytics-Engine",
    sheet: { paper: "#2b1319", ink: "#fdeeda", soft: "#cfa99a", line: "#54303a", accent: "#ffb95c", panel: "#381b22" },
  },
  {
    slug: "tricore-fs",
    stop: 4,
    title: "SaveSpace",
    blurb: "A file system you can watch. Create a file, see its blocks land on the disk, and find out why fragmentation happens.",
    lead: "Operating systems courses explain disk allocation with static diagrams. SaveSpace lets you break one and see what happens.",
    hint: "Each colour is a file. The blocks move when the allocation strategy does.",
    action: "Change allocation",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Node.js", "npm CLI"],
    figures: [
      { value: "5", label: "allocation strategies" },
      { value: "2", label: "guided lessons" },
      { value: "1", label: "npm package spun out" },
    ],
    repo: "https://github.com/cax6505/TriCore-FS",
    live: "https://tricore-fs.vercel.app/",
    sheet: { paper: "#052c46", ink: "#f1f8f8", soft: "#a3c4d1", line: "#1b4d6b", accent: "#ff9a78", panel: "#0a3a59" },
  },
];

export function caseBySlug(slug: string) {
  const c = CASE_STUDIES.find((s) => s.slug === slug);
  if (!c) throw new Error(`No case study called "${slug}"`);
  return c;
}

export function caseMetadata(slug: string): Metadata {
  const c = caseBySlug(slug);
  return { title: c.title, description: c.lead, alternates: { canonical: `/projects/${slug}` } };
}
