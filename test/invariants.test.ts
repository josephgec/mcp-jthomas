import { describe, it, expect } from "vitest";
import contentJson from "../src/content/content.json";
import type { Content } from "../src/content/types.js";

const content = contentJson as Content;

describe("essay invariants", () => {
  it("every essay has a unique slug", () => {
    const slugs = content.essays.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("every essay url is on jthomas.site", () => {
    for (const e of content.essays) {
      expect(e.url).toMatch(/^https:\/\/jthomas\.site\/blog\/[a-z0-9-]+\.html$/);
    }
  });

  it("every essay date is ISO YYYY-MM-DD", () => {
    for (const e of content.essays) {
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(e.date).toString()).not.toBe("Invalid Date");
    }
  });

  it("essay slug matches the url path", () => {
    for (const e of content.essays) {
      expect(e.url).toContain(`/${e.slug}.html`);
    }
  });

  it("body_html and body_text are both non-trivially populated", () => {
    for (const e of content.essays) {
      expect(e.body_html.length).toBeGreaterThan(500);
      expect(e.body_text.length).toBeGreaterThan(500);
    }
  });
});

describe("publication invariants", () => {
  it("every publication has a year between 2000 and the current year", () => {
    const thisYear = new Date().getFullYear();
    for (const p of content.publications) {
      expect(p.year).toBeGreaterThanOrEqual(2000);
      expect(p.year).toBeLessThanOrEqual(thisYear);
    }
  });

  it("every publication has at least one author", () => {
    for (const p of content.publications) {
      expect(p.authors.length).toBeGreaterThan(0);
    }
  });

  it("every publication id is unique", () => {
    const ids = content.publications.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("kind is always one of the documented enum values", () => {
    const allowed = new Set(["patent", "conference", "book_chapter", "thesis", "talk"]);
    for (const p of content.publications) {
      expect(allowed.has(p.kind)).toBe(true);
    }
  });
});

describe("work_experience invariants", () => {
  it("entries are in reverse-chronological order by start_year", () => {
    for (let i = 1; i < content.work_experience.length; i++) {
      expect(content.work_experience[i - 1]!.start_year).toBeGreaterThanOrEqual(
        content.work_experience[i]!.start_year,
      );
    }
  });

  it("end_year (when set) is >= start_year", () => {
    for (const r of content.work_experience) {
      if (r.end_year !== null) {
        expect(r.end_year).toBeGreaterThanOrEqual(r.start_year);
      }
    }
  });

  it("at most one role is current (end_year == null)", () => {
    const current = content.work_experience.filter((r) => r.end_year === null);
    expect(current.length).toBeLessThanOrEqual(1);
  });
});

describe("cv_meta invariants", () => {
  it("email is shaped like an email", () => {
    expect(content.cv_meta.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });

  it("all link fields are absolute https URLs", () => {
    for (const url of Object.values(content.cv_meta.links)) {
      expect(url).toMatch(/^https:\/\//);
    }
  });
});

describe("consulting invariants", () => {
  it("every topic is a non-empty string", () => {
    for (const t of content.consulting.topics) {
      expect(t.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("generated_at", () => {
  it("is a valid ISO timestamp", () => {
    expect(content.generated_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(new Date(content.generated_at).toString()).not.toBe("Invalid Date");
  });
});
