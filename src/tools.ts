import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Content } from "./content/types.js";
import { searchEssays, searchPublications } from "./search.js";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

function ok(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function err(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

export function registerTools(server: McpServer, content: Content): void {
  server.registerTool(
    "search_essays",
    {
      title: "Search essays",
      description:
        "Full-text search across Joseph Thomas's essays on multi-agent reasoning, swarm intelligence, autoresearch, ARC-AGI, LLM fine-tuning (LoRA, DPO, PPO, GRPO), reinforcement learning (DQN), and AI infrastructure. Returns matching essays with title, date, url, tags, and a relevant snippet. Use the returned slug with get_essay to fetch the full text.",
      inputSchema: {
        query: z.string().min(1).describe("Free-text query — keywords, phrases, or topics."),
        limit: z.number().int().min(1).max(20).optional().describe("Max results. Default 5."),
      },
    },
    async ({ query, limit }) => {
      const hits = searchEssays(content.essays, query, limit ?? 5);
      return ok({ query, count: hits.length, results: hits });
    },
  );

  server.registerTool(
    "get_essay",
    {
      title: "Get essay",
      description:
        "Returns the full text of a Joseph Thomas essay by slug. Use slugs returned from search_essays. Available slugs: " +
        content.essays.map((e) => e.slug).join(", "),
      inputSchema: {
        slug: z.string().describe("Essay slug, e.g. 'arc-swarm', 'evolution-arena', 'finetuning'."),
      },
    },
    async ({ slug }) => {
      const essay = content.essays.find((e) => e.slug === slug);
      if (!essay) {
        return err(
          `No essay with slug '${slug}'. Available slugs: ${content.essays.map((e) => e.slug).join(", ")}`,
        );
      }
      return ok({
        slug: essay.slug,
        title: essay.title,
        date: essay.date,
        tags: essay.tags,
        summary: essay.summary,
        url: essay.url,
        body_text: essay.body_text,
      });
    },
  );

  server.registerTool(
    "list_publications",
    {
      title: "List publications",
      description:
        "Lists all of Joseph Thomas's peer-reviewed publications, patents (incl. US Patent 8,838,271 on swarm-based nuclear-spill detection), book chapters, master's thesis, and invited talks. Returns title, authors, venue, year, type, citation count, and url.",
      inputSchema: {},
    },
    async () => ok({ count: content.publications.length, publications: content.publications }),
  );

  server.registerTool(
    "search_publications",
    {
      title: "Search publications",
      description:
        "Searches Joseph Thomas's publications and patents by topic, venue, year, coauthor, or kind. Topics include swarm intelligence, glowworm swarm optimization (GSO), particle swarm optimization, odor-source localization, multi-agent robotics, nuclear spill detection.",
      inputSchema: {
        query: z.string().min(1).describe("Free-text query."),
      },
    },
    async ({ query }) => {
      const hits = searchPublications(content.publications, query);
      return ok({ query, count: hits.length, results: hits });
    },
  );

  server.registerTool(
    "get_bio",
    {
      title: "Get bio",
      description:
        "Joseph Thomas's bio. 'short' is a one-paragraph headline summary; 'long' is the full multi-paragraph biography covering his background from aerospace engineering through swarm robotics research at IISc, a Cornell MEng, and a decade of data-infrastructure work at Amazon and Google Cloud.",
      inputSchema: {
        length: z
          .enum(["short", "long"])
          .optional()
          .describe("'short' (default) or 'long'."),
      },
    },
    async ({ length }) => {
      const which = length ?? "short";
      return ok({ length: which, bio: which === "short" ? content.bio.short : content.bio.long });
    },
  );

  server.registerTool(
    "get_work_experience",
    {
      title: "Get work experience",
      description:
        "Joseph Thomas's professional work history in reverse-chronological order: Google Cloud (2019–present, Software Engineer working on data infrastructure for foundation-model training), Amazon (2017–2019, SDE on big-data ingestion), Datanyze, Ascend Analytics, Global Analytics, and Idea R&D. Each entry has company, role, location, and start/end years.",
      inputSchema: {},
    },
    async () => ok({ count: content.work_experience.length, roles: content.work_experience }),
  );

  server.registerTool(
    "get_consulting_info",
    {
      title: "Get consulting info",
      description:
        "Whether Joseph Thomas is currently available for consulting, the topics he consults on (GenAI architecture, LLMOps, ML infrastructure, synthetic data and RLHF, data platforms, technical due diligence, talks and workshops), and how to reach him.",
      inputSchema: {},
    },
    async () => ok({ available: true, ...content.consulting }),
  );
}
