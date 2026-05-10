import { describe, it, expect } from "vitest";
import contentJson from "../src/content/content.json";
import type { Content } from "../src/content/types.js";
import { searchEssays, searchPublications } from "../src/search.js";

const content = contentJson as Content;

describe("content.json", () => {
  it("has all top-level sections populated", () => {
    expect(content.bio.short.length).toBeGreaterThan(40);
    expect(content.bio.long.length).toBeGreaterThan(80);
    expect(content.work_experience.length).toBeGreaterThanOrEqual(5);
    expect(content.education.length).toBeGreaterThanOrEqual(2);
    expect(content.publications.length).toBeGreaterThanOrEqual(4);
    expect(content.essays.length).toBeGreaterThanOrEqual(5);
    expect(content.consulting.topics.length).toBeGreaterThanOrEqual(4);
    expect(content.cv_meta.email).toMatch(/@/);
  });
});

describe("search_essays", () => {
  it("ARC-AGI query surfaces the arc-swarm essay", () => {
    const hits = searchEssays(content.essays, "ARC-AGI", 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.slug).toBe("arc-swarm");
    expect(hits[0]?.snippet.length).toBeGreaterThan(20);
  });

  it("respects limit", () => {
    const hits = searchEssays(content.essays, "AI", 2);
    expect(hits.length).toBeLessThanOrEqual(2);
  });
});

describe("get_essay", () => {
  it("each essay has substantial body text", () => {
    for (const e of content.essays) {
      expect(e.body_text.length).toBeGreaterThan(2000);
      expect(e.title.length).toBeGreaterThan(10);
    }
  });
});

describe("list_publications", () => {
  it("includes the swarm-optimization patent", () => {
    const patent = content.publications.find((p) => p.kind === "patent");
    expect(patent).toBeDefined();
    expect(patent?.title.toLowerCase()).toContain("swarm");
  });

  it("includes the IISc thesis", () => {
    const thesis = content.publications.find((p) => p.kind === "thesis");
    expect(thesis).toBeDefined();
  });
});

describe("search_publications", () => {
  it("'glowworm' surfaces a publication", () => {
    const hits = searchPublications(content.publications, "glowworm");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.title.toLowerCase()).toContain("glowworm");
  });
});

describe("get_bio", () => {
  it("short bio mentions Google", () => {
    expect(content.bio.short.toLowerCase()).toMatch(/google/);
  });
  it("long bio mentions Cornell or IISc", () => {
    expect(content.bio.long.toLowerCase()).toMatch(/cornell|iisc/);
  });
});

describe("get_work_experience", () => {
  it("Google is the most recent role", () => {
    const first = content.work_experience[0];
    expect(first?.company.toLowerCase()).toContain("google");
    expect(first?.end_year).toBeNull();
  });
});

describe("get_consulting_info", () => {
  it("includes LLMOps as a topic", () => {
    const joined = content.consulting.topics.join(" ").toLowerCase();
    expect(joined).toMatch(/llmops/);
  });
});
