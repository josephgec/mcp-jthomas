import type { Essay, Publication } from "./content/types.js";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function score(text: string, queryTokens: string[]): number {
  if (queryTokens.length === 0) return 0;
  const haystack = text.toLowerCase();
  let s = 0;
  for (const t of queryTokens) {
    let idx = 0;
    while ((idx = haystack.indexOf(t, idx)) !== -1) {
      s += 1;
      idx += t.length;
    }
  }
  return s;
}

export type EssayHit = {
  slug: string;
  title: string;
  date: string;
  url: string;
  tags: string[];
  summary: string;
  snippet: string;
  score: number;
};

export function searchEssays(essays: readonly Essay[], query: string, limit: number): EssayHit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];

  const scored = essays.map((e) => {
    const titleScore = score(e.title, tokens) * 3;
    const tagsScore = score(e.tags.join(" "), tokens) * 2;
    const summaryScore = score(e.summary, tokens) * 2;
    const bodyScore = score(e.body_text, tokens);
    const total = titleScore + tagsScore + summaryScore + bodyScore;
    return { essay: e, total };
  });

  return scored
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
    .map(({ essay, total }) => ({
      slug: essay.slug,
      title: essay.title,
      date: essay.date,
      url: essay.url,
      tags: essay.tags,
      summary: essay.summary,
      snippet: extractSnippet(essay.body_text, tokens),
      score: total,
    }));
}

function extractSnippet(text: string, tokens: string[]): string {
  const lower = text.toLowerCase();
  let bestIdx = -1;
  for (const t of tokens) {
    const idx = lower.indexOf(t);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) bestIdx = idx;
  }
  if (bestIdx === -1) return text.slice(0, 240) + (text.length > 240 ? "…" : "");
  const start = Math.max(0, bestIdx - 80);
  const end = Math.min(text.length, bestIdx + 200);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return prefix + text.slice(start, end).trim() + suffix;
}

export type PublicationHit = Publication & { score: number };

export function searchPublications(pubs: readonly Publication[], query: string): PublicationHit[] {
  const tokens = tokenize(query);
  if (tokens.length === 0) {
    return pubs.map((p) => ({ ...p, score: 0 }));
  }
  const scored = pubs.map((p) => {
    const titleScore = score(p.title, tokens) * 3;
    const venueScore = score(p.venue, tokens) * 2;
    const authorsScore = score(p.authors.join(" "), tokens) * 2;
    const yearScore = score(String(p.year), tokens) * 2;
    const kindScore = score(p.kind, tokens);
    const total = titleScore + venueScore + authorsScore + yearScore + kindScore;
    return { ...p, score: total };
  });
  return scored.filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
}
