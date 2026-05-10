import { writeFileSync } from "node:fs";
import { fetch } from "undici";
import * as cheerio from "cheerio";
import { XMLParser } from "fast-xml-parser";
import type {
  Content,
  Essay,
  Role,
  Education,
  Publication,
  Project,
  GithubRepo,
  ServiceEntry,
  Bio,
  Consulting,
  CvMeta,
} from "./types.js";

const BASE = "https://jthomas.site";

async function get(path: string): Promise<string> {
  const url = `${BASE}${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return await res.text();
}

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function opt<T>(value: T | undefined | null | ""): T | undefined {
  return value === undefined || value === null || value === "" ? undefined : value;
}

type HomeData = {
  bio: Bio;
  work_experience: Role[];
  education: Education[];
  publications: Publication[];
  projects: Project[];
  github_repos: GithubRepo[];
  service: ServiceEntry[];
  cv_meta: CvMeta;
};

function parseHomepage(html: string): HomeData {
  const $ = cheerio.load(html);

  // Bio
  const short = clean($('meta[name="description"]').attr("content") ?? "");
  const longParas: string[] = [];
  $("#about .nb-about p").each((_, el) => {
    longParas.push(clean($(el).text()));
  });
  const long = longParas.join("\n\n");

  // Work experience
  const work_experience: Role[] = [];
  $(".nb-exp").each((_, el) => {
    const $el = $(el);
    const yrsText = clean($el.find(".yrs").text());
    const m = yrsText.match(/(\d{4})\s*[–\-]\s*(\d{4}|present)/i);
    const start_year = m && m[1] ? parseInt(m[1], 10) : 0;
    const end_year = m && m[2] && m[2].toLowerCase() !== "present" ? parseInt(m[2], 10) : null;
    const roleEl = $el.find(".role").clone();
    roleEl.find(".now").remove();
    const role = clean(roleEl.text());
    const where = clean($el.find(".where").text());
    const parts = where.split("·").map((s) => s.trim()).filter(Boolean);
    const company = parts[0] ?? "";
    const location = parts.length > 0 ? parts[parts.length - 1] ?? "" : "";
    const blurb = parts.length > 2 ? parts.slice(1, -1).join(" · ") : undefined;
    const entry: Role = { company, role, location, start_year, end_year };
    if (blurb !== undefined) entry.blurb = blurb;
    work_experience.push(entry);
  });

  // Education
  const education: Education[] = [];
  $(".nb-edu").each((_, el) => {
    const $el = $(el);
    const yearText = clean($el.find(".yrs .years").text());
    const year = parseInt(yearText, 10) || 0;
    const gpaText = clean($el.find(".yrs > div").eq(1).text());
    const gpa = gpaText ? gpaText.replace(/^GPA\s*/i, "") : undefined;
    const degree = clean($el.find("h3").text());
    const institution = clean($el.find(".school").text());
    const focus = clean($el.find(".focus").text());
    let field: string | undefined;
    let thesis: string | undefined;
    if (focus) {
      if (/^thesis:/i.test(focus)) thesis = focus.replace(/^thesis:\s*/i, "");
      else field = focus;
    }
    const entry: Education = { institution, degree, year };
    if (field !== undefined) entry.field = field;
    if (gpa !== undefined) entry.gpa = gpa;
    if (thesis !== undefined) entry.thesis = thesis;
    education.push(entry);
  });

  // Publications
  const publications: Publication[] = [];
  $(".nb-bib li").each((i, el) => {
    const $el = $(el);
    const titleA = $el.find(".title");
    let title: string;
    let url: string | undefined;
    if (titleA.length > 0) {
      title = clean(titleA.text());
      url = opt(titleA.attr("href"));
    } else {
      // Talks have no link — title is the bare text node before .meta
      const $secondSpan = $el.find("> span").eq(1).clone();
      $secondSpan.find(".meta, .type").remove();
      title = clean($secondSpan.text());
    }
    const $meta = $el.find(".meta").clone();
    const $type = $meta.find(".type");
    const typeRaw = clean($type.text()).toLowerCase();
    $type.remove();
    const metaText = clean($meta.text());
    const kind: Publication["kind"] =
      typeRaw === "patent"
        ? "patent"
        : typeRaw === "conference"
          ? "conference"
          : typeRaw === "book chapter"
            ? "book_chapter"
            : typeRaw === "thesis"
              ? "thesis"
              : "talk";
    const yearMatches = metaText.match(/(19|20)\d{2}/g);
    const year = yearMatches && yearMatches.length > 0
      ? parseInt(yearMatches[yearMatches.length - 1] ?? "0", 10)
      : 0;
    const citesText = clean($el.find(".cites").text());
    const citationsMatch = citesText.match(/(\d+)/);
    const citations = citationsMatch && citationsMatch[1] ? parseInt(citationsMatch[1], 10) : undefined;
    const metaParts = metaText.split(/\s*·\s*/).filter(Boolean);
    let authors: string[] = [];
    let venue = "";
    if (kind === "talk") {
      authors = ["Joseph Thomas"];
      venue = metaParts[0] ?? "";
    } else {
      const authorsRaw = metaParts[0] ?? "";
      authors = authorsRaw
        .split(/,| and /)
        .map((s) => clean(s))
        .filter(Boolean);
      const emVenue = clean($el.find(".meta em").text());
      venue = emVenue || metaParts[1] || "";
    }
    const entry: Publication = {
      id: `pub-${String(i + 1).padStart(2, "0")}`,
      title,
      authors,
      venue,
      year,
      kind,
    };
    if (citations !== undefined) entry.citations = citations;
    if (url !== undefined) entry.url = url;
    publications.push(entry);
  });

  // Highlight projects (selected work)
  const projects: Project[] = [];
  $(".nb-high-card").each((_, el) => {
    const $el = $(el);
    const kicker = clean($el.find("> .kicker").text());
    const name = clean($el.find("h3").text());
    const description = clean($el.find("> div > p").first().text());
    const tags: string[] = [];
    $el.find(".nb-tag").each((_, t) => {
      tags.push(clean($(t).text()));
    });
    projects.push({
      name,
      description: kicker ? `${kicker} — ${description}` : description,
      tags,
    });
  });

  // GitHub repos
  const github_repos: GithubRepo[] = [];
  $(".nb-proj-card").each((_, el) => {
    const $el = $(el);
    const name = clean($el.find(".name").text());
    const language = clean($el.find(".lang").text());
    const description = clean($el.find("p").text());
    const url = $el.attr("href") ?? "";
    github_repos.push({ name, language, description, url });
  });

  // Service
  const service: ServiceEntry[] = [];
  $(".nb-service li").each((_, el) => {
    const $el = $(el);
    const $text = $el.find(".text");
    const url = opt($text.find("a").first().attr("href"));
    const full = clean($text.text());
    const m = full.match(/^(.+?)\s+[—\-]\s+(.+)$/);
    const role = m && m[1] ? m[1] : full;
    const venue = m && m[2] ? m[2] : "";
    const entry: ServiceEntry = { role, venue };
    if (url !== undefined) entry.url = url;
    service.push(entry);
  });

  const headline = clean($(".nb-hero h1").text());
  const cv_meta: CvMeta = {
    name: "Joseph Thomas",
    headline,
    location: "Saratoga, CA",
    email: "hello@jthomas.site",
    links: {
      linkedin: "https://www.linkedin.com/in/joseph-t-a6883013/",
      scholar: "https://scholar.google.com/citations?user=6RHIGk4AAAAJ",
      github: "https://github.com/josephgec",
    },
  };

  return {
    bio: { short, long },
    work_experience,
    education,
    publications,
    projects,
    github_repos,
    service,
    cv_meta,
  };
}

type FeedItem = {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  url: string;
};

function parseFeed(xml: string): FeedItem[] {
  const parser = new XMLParser({ ignoreAttributes: false });
  const obj = parser.parse(xml) as {
    rss: {
      channel: {
        item: Array<{
          title: string;
          link: string;
          pubDate: string;
          description?: string;
          category?: string | string[];
        }>;
      };
    };
  };
  const items = obj.rss.channel.item;
  return items.map((it) => {
    const url = String(it.link);
    const slug = url.replace(/^.*\/blog\//, "").replace(/\.html$/, "");
    const title = String(it.title);
    const date = new Date(String(it.pubDate)).toISOString().slice(0, 10);
    const cats = it.category;
    const tags = !cats ? [] : Array.isArray(cats) ? cats.map(String) : [String(cats)];
    const summary = clean(String(it.description ?? ""));
    return { slug, title, date, tags, summary, url };
  });
}

async function loadEssayBody(url: string): Promise<{ body_text: string; body_html: string }> {
  const path = url.replace(BASE, "");
  const html = await get(path);
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const $body = $(".post-body");
  const body_html = $body.html() ?? "";
  const body_text = clean($body.text());
  return { body_text, body_html };
}

function parseConsulting(html: string): Consulting {
  const $ = cheerio.load(html);
  const summary = clean($(".cons-hero .lede").text());
  const topics: string[] = [];
  $(".cons-card h3").each((_, el) => {
    topics.push(clean($(el).text()));
  });
  const contact = "hello@jthomas.site";
  return { summary, topics, contact };
}

async function main(): Promise<void> {
  console.log(`Fetching ${BASE}/`);
  const home = await get("/");
  const homeData = parseHomepage(home);

  console.log(`Fetching ${BASE}/blog/feed.xml`);
  const feedXml = await get("/blog/feed.xml");
  const feedItems = parseFeed(feedXml);

  console.log(`Fetching ${feedItems.length} essays:`);
  const essays: Essay[] = [];
  for (const it of feedItems) {
    console.log(`  · ${it.slug}`);
    const { body_text, body_html } = await loadEssayBody(it.url);
    essays.push({ ...it, body_text, body_html });
  }

  console.log(`Fetching ${BASE}/consulting.html`);
  const consHtml = await get("/consulting.html");
  const consulting = parseConsulting(consHtml);

  const content: Content = {
    ...homeData,
    essays,
    consulting,
    generated_at: new Date().toISOString(),
  };

  const out = "src/content/content.json";
  writeFileSync(out, JSON.stringify(content, null, 2) + "\n", "utf-8");
  console.log(`\nWrote ${out}`);
  console.log(`  bio.short        ${content.bio.short.slice(0, 70)}${content.bio.short.length > 70 ? "…" : ""}`);
  console.log(`  bio.long         ${content.bio.long.length} chars`);
  console.log(`  work_experience  ${content.work_experience.length}`);
  console.log(`  education        ${content.education.length}`);
  console.log(`  publications     ${content.publications.length}`);
  console.log(`  essays           ${content.essays.length}  (avg ${Math.round(essays.reduce((a, e) => a + e.body_text.length, 0) / Math.max(essays.length, 1))} chars body)`);
  console.log(`  projects         ${content.projects.length}`);
  console.log(`  github_repos     ${content.github_repos.length}`);
  console.log(`  service          ${content.service.length}`);
  console.log(`  consulting       ${content.consulting.topics.length} topics`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
