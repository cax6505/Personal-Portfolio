import type { Metadata } from "next";
import { ResumeTools } from "@/components/resume-tools";
import { ACHIEVEMENTS_DATA, CONTACT_DATA, EXPERIENCES_DATA, HERO_DATA, PROJECTS_DATA, SKILLS_DATA } from "@/lib/portfolio-data";

export const metadata: Metadata = {
  title: "Résumé",
  description: "Experience, projects, skills and education of Charan Adithya.",
  alternates: { canonical: "/resume" },
};

export default function Resume() {
  return (
    <div className="resume-page">
      <ResumeTools />
      <article className="resume" data-solid>
        <header>
          <div>
            <h1>{HERO_DATA.name}</h1>
            <p>Product engineer and AI/ML developer</p>
          </div>
          <address style={{ fontStyle: "normal" }}>
            <a href={CONTACT_DATA.socials.email}>{CONTACT_DATA.email}</a>
            <br />
            <a href={HERO_DATA.socials.phone}>{CONTACT_DATA.phone}</a>
            <br />
            <a href={CONTACT_DATA.socials.github}>github.com/cax6505</a>
            <br />
            <a href={CONTACT_DATA.socials.linkedin}>linkedin.com/in/charan-adithya-kolli</a>
          </address>
        </header>
        <section>
          <h2>Experience</h2>
          {EXPERIENCES_DATA.map((e) => (
            <div key={e.company}>
              <div className="row">
                <h3>{e.role}, {e.company}</h3>
                <span>{e.period}</span>
              </div>
              <ul>{e.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ))}
        </section>
        <section>
          <h2>Projects</h2>
          {PROJECTS_DATA.map((p) => (
            <div key={p.slug}>
              <h3><a href={p.githubUrl}>{p.title}</a></h3>
              <p>{p.description}</p>
              <p>{p.tech.join(", ")}</p>
            </div>
          ))}
        </section>
        <section>
          <h2>Skills</h2>
          <dl>
            {SKILLS_DATA.flatMap((s) => [<dt key={s.category}>{s.category}</dt>, <dd key={`${s.category}-items`}>{s.items.join(", ")}</dd>])}
          </dl>
        </section>
        <section>
          <h2>Recognition</h2>
          {ACHIEVEMENTS_DATA.map((a) => (
            <div key={a.title}>
              <div className="row"><h3>{a.title}</h3><span>{a.metric}</span></div>
              <p>{a.description}</p>
            </div>
          ))}
        </section>
        <section>
          <h2>Education</h2>
          <div>
            <div className="row"><h3>B.Tech in Computer Science and Artificial Intelligence</h3><span>2023 – Present</span></div>
            <p>{HERO_DATA.university}</p>
          </div>
        </section>
      </article>
    </div>
  );
}
