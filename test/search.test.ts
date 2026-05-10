import { describe, it, expect } from "vitest";
import contentJson from "../src/content/content.json";
import type { Content, Essay } from "../src/content/types.js";
import { searchEssays, searchPublications } from "../src/search.js";

const content = contentJson as Content;

function essay(overrides: Partial<Essay>): Essay {
  return {
    slug: "test",
    title: "",
    date: "2026-01-01",
    tags: [],
    summary: "",
    body_text: "",
    body_html: "",
    url: "https://jthomas.site/blog/test.html",
    ...overrides,
  };
}

describe("searchEssays — behavior", () => {
  it("empty query returns no results", () => {
    expect(searchEssays(content.essays, "", 10)).toEqual([]);
    expect(searchEssays(content.essays, "   ", 10)).toEqual([]);
  });

  it("no-match query returns empty array (not null/undefined)", () => {
    const hits = searchEssays(content.essays, "zzzzzqqqq-no-such-token", 10);
    expect(hits).toEqual([]);
  });

  it("is case-insensitive", () => {
    const lower = searchEssays(content.essays, "swarm", 5);
    const upper = searchEssays(content.essays, "SWARM", 5);
    const mixed = searchEssays(content.essays, "SwArM", 5);
    expect(lower.map((h) => h.slug)).toEqual(upper.map((h) => h.slug));
    expect(lower.map((h) => h.slug)).toEqual(mixed.map((h) => h.slug));
  });

  it("title match outranks body match for the same occurrence count (3x weight)", () => {
    const docs: Essay[] = [
      essay({ slug: "body-only", title: "Unrelated header", body_text: "alpha" }),
      essay({ slug: "title-hit", title: "alpha", body_text: "irrelevant prose" }),
    ];
    // body-only score = 1·1 = 1; title-hit score = 1·3 = 3
    const hits = searchEssays(docs, "alpha", 5);
    expect(hits[0]?.slug).toBe("title-hit");
  });

  it("tag match contributes (2x weight)", () => {
    const docs: Essay[] = [
      essay({ slug: "no-tag", title: "x", body_text: "x" }),
      essay({ slug: "tag-hit", title: "x", tags: ["beta"], body_text: "x" }),
    ];
    const hits = searchEssays(docs, "beta", 5);
    expect(hits[0]?.slug).toBe("tag-hit");
  });

  it("respects limit even when more matches exist", () => {
    const docs: Essay[] = Array.from({ length: 10 }, (_, i) =>
      essay({ slug: `doc-${i}`, title: "shared shared shared" }),
    );
    expect(searchEssays(docs, "shared", 3)).toHaveLength(3);
  });

  it("snippet contains the matched token", () => {
    const hits = searchEssays(content.essays, "swarm", 1);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.snippet.toLowerCase()).toContain("swarm");
  });

  it("snippet from mid-document is bracketed by ellipses", () => {
    const long = "lorem ipsum ".repeat(200) + "needle " + "dolor sit ".repeat(200);
    const docs: Essay[] = [essay({ slug: "long", title: "x", body_text: long })];
    const hits = searchEssays(docs, "needle", 1);
    expect(hits[0]?.snippet.startsWith("…")).toBe(true);
    expect(hits[0]?.snippet.endsWith("…")).toBe(true);
    expect(hits[0]?.snippet).toContain("needle");
  });

  it("multi-token query matches when any token hits", () => {
    const docs: Essay[] = [essay({ slug: "d", title: "snake reinforcement learning" })];
    const hits = searchEssays(docs, "snake nonexistenttoken", 5);
    expect(hits).toHaveLength(1);
  });

  it("ignores tokens shorter than 2 characters", () => {
    // Single-char tokens are filtered. "ai" (2 chars) should still work.
    const docs: Essay[] = [essay({ slug: "d", title: "ai" })];
    expect(searchEssays(docs, "a", 5)).toEqual([]);
    expect(searchEssays(docs, "ai", 5)).toHaveLength(1);
  });
});

describe("searchPublications — behavior", () => {
  it("year query (e.g. '2014') surfaces publications from that year", () => {
    const hits = searchPublications(content.publications, "2014");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.year).toBe(2014);
  });

  it("coauthor query surfaces co-authored work", () => {
    const hits = searchPublications(content.publications, "Ghose");
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) {
      expect(h.authors.join(" ").toLowerCase()).toContain("ghose");
    }
  });

  it("kind query ('patent') surfaces the patent", () => {
    const hits = searchPublications(content.publications, "patent");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.kind).toBe("patent");
  });

  it("empty query returns all with score 0 (degenerate but defined)", () => {
    const hits = searchPublications(content.publications, "");
    expect(hits).toHaveLength(content.publications.length);
    expect(hits.every((h) => h.score === 0)).toBe(true);
  });
});
