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
  /** A real capture or figure from the project. `focus` is the corner the small card on the home page shows. */
  image: { src: string; width: number; height: number; alt: string; caption: string; focus?: string };
  /** What kind of work it is, for lists. */
  field: string;
  sheet: { paper: string; ink: string; soft: string; line: string; accent: string; panel: string };
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: "ipl-auction-pro",
    stop: 1,
    title: "DraftForge",
    field: "Real-time web app",
    blurb: "An IPL auction you can play alone against AI franchises or live with nine friends. When ten people bid in the same moment, exactly one bid wins.",
    lead: "A real-time auction room for cricket fans, built so that ten people pressing Bid in the same instant can never break it.",
    hint: "Ten managers in the stands, one ball. The winning bid takes the wicket.",
    action: "Send ten bids at once",
    tech: ["Next.js", "TypeScript", "Supabase", "PostgreSQL", "WebSockets"],
    figures: [
      { value: "50+", label: "bids a second, per room" },
      { value: "<150 ms", label: "for every screen to catch up" },
      { value: "471", label: "real players in the pool" },
    ],
    repo: "https://github.com/cax6505/DraftForge",
    live: "https://auction-simulator-six.vercel.app",
    image: { src: "/work/draftforge.webp", width: 1440, height: 900, alt: "The DraftForge auction screen, with Cameron Green up for sale and a leading bid of 2.25 crore", caption: "A solo auction in progress against nine AI franchises.", focus: "0 0" },
    sheet: { paper: "#0e140b", ink: "#f8f1dc", soft: "#aab39b", line: "#2c3823", accent: "#ffd02a", panel: "#182112" },
  },
  {
    slug: "modelroute",
    stop: 2,
    title: "ModelRoute",
    field: "LLM infrastructure",
    blurb: "One endpoint for 23 free AI models. It picks a model for each prompt, checks the answer where it can, and gives you a receipt that says why.",
    lead: "Free AI models are good, but each one has its own limits, outages and weak spots. ModelRoute puts them behind one address and keeps the evidence.",
    hint: "Prompts leave the router and run to four of its providers. Cut one off and see where they go.",
    action: "Take a provider down",
    tech: ["TypeScript", "Next.js", "PostgreSQL", "SQLite", "Groq", "Gemini", "OpenRouter"],
    figures: [
      { value: "23", label: "free models behind one endpoint" },
      { value: "6", label: "providers, each with its own limits" },
      { value: "$0", label: "a paid model is refused before it is called" },
    ],
    repo: "https://github.com/cax6505/ModelRoute",
    live: "https://model-route.vercel.app",
    image: { src: "/work/modelroute.webp", width: 1440, height: 900, alt: "The ModelRoute home page, with an example receipt showing which model answered and which checks it passed", caption: "Each answer comes with a receipt: who answered, why, and what was checked.", focus: "100% 30%" },
    sheet: { paper: "#04111a", ink: "#e6f7fa", soft: "#8fb0b8", line: "#15323f", accent: "#7fe9f5", panel: "#0a1d29" },
  },
  {
    slug: "halfspace",
    stop: 3,
    title: "HalfSpace",
    field: "Natural language processing",
    blurb: "Search football the way you talk about it. A plain sentence becomes structured filters, and hybrid search finds the passages of play that match.",
    lead: "Analysts think in sentences: “show me counter-attacks from the left”. HalfSpace turns that sentence into a search over event data, and turns the results into a scouting report that cites its evidence.",
    hint: "Three searches, played out on the board. The moves are illustrations, like the app's sample mode.",
    action: "Search for a move",
    tech: ["Python", "FastAPI", "PyTorch", "LangGraph", "pgvector", "Redis", "Next.js"],
    figures: [
      { value: "6", label: "filters read from one sentence" },
      { value: "2", label: "searches fused: meaning and keywords" },
      { value: "5", label: "steps behind each scouting report" },
    ],
    repo: "https://github.com/cax6505/HalfSpace",
    image: { src: "/work/halfspace.webp", width: 1440, height: 900, alt: "HalfSpace showing the search “Find counter-attack sequences”, the parsed filters, two results and a pitch", caption: "The search page in sample mode. The phase filter was filled in from the sentence.", focus: "0 20%" },
    sheet: { paper: "#0d1511", ink: "#eff5e2", soft: "#9db3a3", line: "#24382d", accent: "#d3ff35", panel: "#152119" },
  },
  {
    slug: "malaria-cells",
    stop: 4,
    title: "Malaria Cells",
    field: "Computer vision",
    blurb: "I retrained a published malaria detector from scratch to see if its results hold up. The accuracy did. One of its explanations did not.",
    lead: "A reproduction of DANet, a small attention network that spots malaria parasites in photos of single blood cells, with an audit of what the paper claims.",
    hint: "Stained red blood cells. The purple rings are parasites.",
    action: "Classify the cells",
    tech: ["Python", "PyTorch", "CNN", "Attention", "Grad-CAM", "Google Colab"],
    figures: [
      { value: "97.59%", label: "accuracy on 5,512 test cells (paper: 97.95%)" },
      { value: "2.31M", label: "parameters, same as the paper" },
      { value: "74", label: "infected cells it still missed" },
    ],
    repo: "https://github.com/cax6505/Malaria-cell-detection",
    image: { src: "/work/malaria.webp", width: 1660, height: 572, alt: "Six photos of infected blood cells above heat maps of where the model looked. Several heat maps light up the black corners instead of the parasite", caption: "Top: infected cells. Bottom: where the model looked. The red corners are the problem.", focus: "0 0" },
    sheet: { paper: "#fbeceb", ink: "#35081f", soft: "#8a4a5f", line: "#e9c3c6", accent: "#a3005f", panel: "#ffffff" },
  },
  {
    slug: "predictive-sales-analytics",
    stop: 5,
    title: "Predictive Sales",
    field: "Machine learning",
    blurb: "A machine learning pipeline that ranks customers by how likely they are to buy again within 180 days, without letting the future leak into training.",
    lead: "Most customers never come back. This pipeline ranks the ones who might, and is honest about how hard that is.",
    hint: "One hundred parcels, one per customer. Only about three will be back.",
    action: "Find the three",
    tech: ["Python", "scikit-learn", "Random Forest", "TF-IDF", "Pandas", "YAML"],
    figures: [
      { value: "1.57×", label: "precision over random, top 10%" },
      { value: "97 : 3", label: "class imbalance" },
      { value: "180", label: "day forecast window" },
    ],
    repo: "https://github.com/cax6505/Predictive-Sales-Analytics-Engine",
    image: { src: "/work/sales.webp", width: 1440, height: 545, alt: "ROC and precision-recall curves for three models. All sit only a little above the chance line", caption: "Three models on held-out customers. All beat chance, none by much.", focus: "0 0" },
    sheet: { paper: "#211712", ink: "#fbeedd", soft: "#c2a690", line: "#47352a", accent: "#ffb52e", panel: "#2e211a" },
  },
  {
    slug: "tricore-fs",
    stop: 6,
    title: "SaveSpace",
    field: "Systems, visualised",
    blurb: "A file system you can watch. Create a file, see its blocks land on the disk, and find out why fragmentation happens.",
    lead: "Operating systems courses explain disk allocation with static diagrams. SaveSpace lets you break one and see what happens.",
    hint: "Each colour is a file. The blocks move when the allocation strategy does.",
    action: "Change allocation",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "Node.js", "npm CLI"],
    figures: [
      { value: "5", label: "allocation strategies" },
      { value: "2", label: "guided lessons" },
      { value: "512", label: "blocks on the simulated disk" },
    ],
    repo: "https://github.com/cax6505/TriCore-FS",
    live: "https://tri-core-fs.vercel.app/",
    image: { src: "/work/savespace.webp", width: 1440, height: 900, alt: "The SaveSpace simulator with six files on disk and one file's blocks highlighted", caption: "Six files on a 512-block disk. The dark blocks belong to photo.png.", focus: "0 100%" },
    sheet: { paper: "#0a1a2b", ink: "#eef6fc", soft: "#9ab5cb", line: "#1f3d58", accent: "#ff9a78", panel: "#11283f" },
  },
];

/** Smaller projects, in the order their frames hang in the gallery. */
export interface SideProject {
  title: string;
  field: string;
  blurb: string;
  repo: string;
  live?: string;
}
export const MORE_WORK: SideProject[] = [
  { title: "KeepAlive", field: "Web app", blurb: "When a match stream stalls, a live event feed keeps going, then a recap catches you up.", repo: "https://github.com/cax6505/KeepAlive", live: "https://keepalive-rho.vercel.app" },
  { title: "Finance Manager", field: "Java, Spring Boot", blurb: "Income, spending and savings goals. The build fails if test coverage drops below 80%.", repo: "https://github.com/cax6505/Personal_Finance_Manager", live: "https://personal-finance-manager-0ikb.onrender.com" },
  { title: "Skin Tone Classifier", field: "Computer vision", blurb: "EfficientNetB0, fine-tuned to sort photos into three skin tones for a fashion project.", repo: "https://github.com/cax6505/SkinTone-Classification" },
  { title: "Veyra", field: "System design", blurb: "A mini UPI wallet with retry-safe transfers and an append-only ledger. No real money moves.", repo: "https://github.com/cax6505/Veyra" },
  { title: "Folder Organiser", field: "Command line tool", blurb: "Sorts a messy folder by file type. It can copy instead of move, and asks before moving.", repo: "https://github.com/cax6505/Smart_folder_organizer" },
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
