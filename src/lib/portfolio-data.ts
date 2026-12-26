// =============================================================================
// Portfolio Data — Single Source of Truth (Synchronized with Official Resume)
// =============================================================================

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
export const HERO_DATA = {
  name: "Charan Adithya",
  firstName: "Charan",
  lastName: "Adithya",
  tagline:
    "Product Engineer & AI/ML Specialist. B.Tech Computer Science & AI student at Newton School of Technology (Rishihood University).",
  university: "Newton School of Technology, Rishihood University",
  availabilityLabel: "Open for engineering roles & collaborations",
  socials: {
    github: "https://github.com/cax6505",
    linkedin: "https://linkedin.com/in/charan-adithya-kolli",
    email: "mailto:charanadithya6505@gmail.com",
    phone: "tel:+917995949632",
  },
} as const;

// ---------------------------------------------------------------------------
// About
// ---------------------------------------------------------------------------
export interface AboutCard {
  title: string;
  detail: string;
  description: string;
}

export const ABOUT_SUMMARY =
  "Computer Science & Artificial Intelligence student at Newton School of Technology with hands-on experience as a Product Engineer Intern at IIT Roorkee (SSF). Specialized in building high-throughput React/Next.js platforms, concurrency-safe distributed state engines, and intelligent LLM routing gateways. Selected among top 3,000 nationwide in the Amazon ML Summer School (top 2.3%).";

export const ABOUT_CARDS: AboutCard[] = [
  {
    title: "Academic Foundation",
    detail: "B.Tech in CS & AI (2023 – Present)",
    description:
      "Newton School of Technology, Rishihood University. Core study in software engineering, data structures & algorithms, operating systems, and artificial intelligence.",
  },
  {
    title: "Product Engineering",
    detail: "IIT Roorkee Intern (260M+ Users)",
    description:
      "Shipped code-split React/Next.js portals serving government schemes, scholarships, and job listings. Boosted application completion rates by 40% via ML recommendation engines and authored 50+ Cypress E2E tests.",
  },
  {
    title: "AI/ML Specialization",
    detail: "Amazon ML Summer School (Top 2.3%)",
    description:
      "Selected among top 3,000 applicants out of 130,000+ candidates (~2.3% acceptance rate) for advanced lectures in machine learning algorithms, deep learning models, transfer learning, and production MLOps.",
  },
];

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------
export interface ExperienceEntry {
  role: string;
  company: string;
  period: string;
  points: string[];
}

export const EXPERIENCES_DATA: ExperienceEntry[] = [
  {
    role: "Product Engineer Intern",
    company: "IIT Roorkee (SSF) — Remote",
    period: "Nov 2024 – Apr 2025",
    points: [
      "Reduced initial bundle size and improved load times on low-bandwidth networks by implementing code-splitting and lazy-loading in a React portal serving government schemes, scholarships, and job listings.",
      "Lifted application completion rate by 40% by designing and shipping a recommendation engine that personalizes scheme/job matching using user profile data and behavioral signals.",
      "Cut production regressions by building a Python scraping pipeline to ingest & normalize scheme data from government portals, and authoring 50+ Cypress E2E tests covering critical user flows.",
      "Designed a mobile-first UI/UX system in Figma (0-to-1 screens) and translated it into a reusable React component library adopted platform-wide for 260M+ users.",
    ],
  },
];

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------
export interface ProjectItem {
  title: string;
  slug: string;
  repoKey: string;
  description: string;
  longDescription: string;
  tech: string[];
  githubUrl: string;
}

export const PROJECTS_DATA: ProjectItem[] = [
  {
    title: "DraftForge — IPL Mega Auction Simulator",
    slug: "ipl-auction-pro",
    repoKey: "ipl",
    description:
      "Real-time multiplayer cricket manager draft room running 50+ bids/sec with sub-150ms WS sync & zero budget race conditions.",
    longDescription:
      "Built an atomic PostgreSQL bidding engine (RPC + SELECT ... FOR UPDATE) handling 50+ bids/sec across 10 concurrent players with 0 race conditions or purse overdrafts. Reduced state sync latency to <150ms via Supabase Postgres CDC over filtered WebSocket channels. Engineered an idempotent state-machine with optimistic lock guards to guarantee 100% state accuracy across auction rounds.",
    tech: [
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Supabase",
      "PostgreSQL",
      "WebSockets",
      "Postgres CDC",
    ],
    githubUrl: "https://github.com/cax6505/DraftForge",
  },
  {
    title: "ModelRoute — LLM Routing Engine & API Gateway",
    slug: "modelroute",
    repoKey: "modelroute",
    description:
      "High-throughput LLM gateway with <0.4ms regex classifier, 1,000+ RPM rate limiting, 60% p95 latency cut & 99.99% circuit breaker uptime.",
    longDescription:
      "Built a high-throughput LLM routing engine achieving <0.4ms regex prompt classification across 8 categories, cutting routing overhead by 85%. Dynamic provider dispatch reduced p95 request latency by 60% and average token costs by 35–45%. Implemented a stateful Circuit Breaker delivering 99.99% availability with <50ms failover, 1,000+ RPM Upstash Redis sliding-window rate limiting, and SSE streaming with sub-100ms TTFT.",
    tech: [
      "TypeScript",
      "Next.js 15",
      "PostgreSQL",
      "Upstash Redis",
      "Groq",
      "Gemini",
      "Ollama",
    ],
    githubUrl: "https://github.com/cax6505/ModelRoute",
  },
  {
    title: "HalfSpace — Natural Language Search for Football",
    slug: "halfspace",
    repoKey: "halfspace",
    description:
      "NLP search and scouting over StatsBomb open data: an LLM parses a sentence into six validated filters, then pgvector and full-text results are fused and reranked.",
    longDescription:
      "Built a FastAPI retrieval service that parses questions into validated filters, runs vector and Postgres full-text search in parallel, merges ranks with reciprocal rank fusion and reranks with a cross-encoder. A five-step LangGraph workflow writes scouting reports and drops claims without evidence. Includes a PyTorch transformer that embeds possession sequences with contrastive learning. Retrieval accuracy has not been measured yet.",
    tech: ["Python", "FastAPI", "PyTorch", "LangGraph", "pgvector", "Redis", "Next.js"],
    githubUrl: "https://github.com/cax6505/HalfSpace",
  },
  {
    title: "Malaria Cell Detection — DANet Reproduction",
    slug: "malaria-cells",
    repoKey: "malaria",
    description:
      "Computer vision: retrained a dilated attention network on 27,558 NIH cell images and reached 97.59% test accuracy, within 0.4 points of the paper. Grad-CAM audit found the model often looks at image corners.",
    longDescription:
      "Reproduced DANet-S in PyTorch after fixing two bugs in the official code. Reported bootstrap confidence intervals, a corrected ROC-AUC of 0.996 and a Grad-CAM audit, then tested a circular mask with stain augmentation (97.37% on masked inputs). Results are for a cell-level split and say nothing about unseen patients.",
    tech: ["Python", "PyTorch", "CNN", "Attention", "Grad-CAM"],
    githubUrl: "https://github.com/cax6505/Malaria-cell-detection",
  },
  {
    title: "Predictive Sales Analytics Engine",
    slug: "predictive-sales-analytics",
    repoKey: "sales",
    description:
      "Leakage-safe customer repeat purchase forecasting pipeline predicting 180-day returns with 1.57x precision lift.",
    longDescription:
      "Built using Python, scikit-learn, Random Forest, TF-IDF, Pandas, YAML Configs, and MLOps principles. Features strict temporal train/val/test splits, freight ratio engineering, review embeddings, and class imbalance handling (97:3).",
    tech: [
      "Python",
      "scikit-learn",
      "Random Forest",
      "TF-IDF",
      "MLOps",
      "Pandas",
      "YAML",
    ],
    githubUrl:
      "https://github.com/cax6505/Predictive-Sales-Analytics-Engine",
  },
  {
    title: "SaveSpace — File System Simulator",
    slug: "tricore-fs",
    repoKey: "tricore",
    description:
      "Interactive OS education platform simulating disk block allocation, inode inspection, and smart file organization.",
    longDescription:
      "Built using Next.js, TypeScript, Tailwind CSS, and deployed on Vercel. Features a visual file system simulator with Contiguous, Linked, Indexed, FAT, and Unix-style allocation strategies, fragmentation visualization, inode metadata inspection, a Finder-style smart file organizer, and a standalone npm CLI package.",
    tech: [
      "Next.js",
      "TypeScript",
      "Tailwind CSS",
      "Node.js",
      "Vercel",
      "npm CLI",
    ],
    githubUrl: "https://github.com/cax6505/TriCore-FS",
  },
];

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------
export interface SkillGroup {
  category: string;
  items: string[];
}

export const SKILLS_DATA: SkillGroup[] = [
  {
    category: "Languages",
    items: ["TypeScript", "JavaScript", "Python", "Java", "SQL"],
  },
  {
    category: "Frameworks",
    items: [
      "React",
      "Next.js",
      "Node.js",
      "Express.js",
      "FastAPI",
      "Spring Boot",
      "Tailwind CSS",
    ],
  },
  {
    category: "Databases & APIs",
    items: [
      "PostgreSQL",
      "Prisma",
      "Supabase",
      "Upstash Redis",
      "REST APIs",
      "WebSockets",
      "JWT/OAuth",
    ],
  },
  {
    category: "Tools & DevOps",
    items: [
      "Git",
      "GitHub",
      "Vercel",
      "Docker",
      "AWS (EC2, S3)",
      "Cypress",
      "Figma",
    ],
  },
  {
    category: "Machine Learning",
    items: ["PyTorch", "TensorFlow", "Scikit-Learn", "Pandas", "Transfer Learning"],
  },
  {
    category: "NLP & LLMs",
    items: ["TF-IDF", "Embeddings", "Hybrid Search", "LangGraph", "Groq & Gemini APIs", "Ollama"],
  },
  {
    category: "Computer Vision",
    items: ["CNN", "Attention", "EfficientNet", "Grad-CAM"],
  },
];

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------
export interface AchievementHighlight {
  metric: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS_DATA: AchievementHighlight[] = [
  {
    metric: "Top 2.3%",
    title: "Amazon ML Summer School Selection",
    description:
      "Selected among the top 3,000 out of 130,000+ applicants (~2.3% acceptance rate) for advanced machine learning, deep learning, and production MLOps training.",
  },
  {
    metric: "3rd / 25 Teams",
    title: "StealthFire Hackathon Finalist",
    description:
      "Secured 3rd place out of 25 engineering teams by building a QR-based digital student ID system that solves lost-card recovery.",
  },
];

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------
export const CONTACT_DATA = {
  email: "charanadithya6505@gmail.com",
  phone: "+91 79959 49632",
  formEndpoint: "/api/contact",
  subtitle:
    "Have an engineering role, an internship opportunity, or a project to build? Drop a message below.",
  socials: {
    github: "https://github.com/cax6505",
    linkedin: "https://linkedin.com/in/charan-adithya-kolli",
    email: "mailto:charanadithya6505@gmail.com",
  },
} as const;
