import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Content, Essay } from "./content/types.js";

function essayToMarkdown(e: Essay): string {
  return [
    `# ${e.title}`,
    ``,
    `**Date:** ${e.date}  `,
    `**Tags:** ${e.tags.join(", ")}  `,
    `**URL:** ${e.url}`,
    ``,
    `> ${e.summary}`,
    ``,
    `---`,
    ``,
    e.body_text,
  ].join("\n");
}

function bioToMarkdown(content: Content): string {
  return [
    `# Joseph Thomas`,
    ``,
    `${content.cv_meta.headline}`,
    ``,
    `**Location:** ${content.cv_meta.location}  `,
    `**Email:** ${content.cv_meta.email}  `,
    `**LinkedIn:** ${content.cv_meta.links.linkedin}  `,
    `**Google Scholar:** ${content.cv_meta.links.scholar}  `,
    `**GitHub:** ${content.cv_meta.links.github}`,
    ``,
    `## Bio`,
    ``,
    content.bio.long,
  ].join("\n");
}

export function registerResources(server: McpServer, content: Content): void {
  server.registerResource(
    "about",
    "jthomas://about",
    {
      title: "About Joseph Thomas",
      description: "Long-form biography of Joseph Thomas with contact links.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: bioToMarkdown(content),
        },
      ],
    }),
  );

  server.registerResource(
    "cv",
    "jthomas://cv",
    {
      title: "Curriculum vitae (JSON)",
      description: "Structured CV: identity, work experience, education, publications.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(
            {
              cv_meta: content.cv_meta,
              work_experience: content.work_experience,
              education: content.education,
              publications: content.publications,
              service: content.service,
            },
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.registerResource(
    "publications",
    "jthomas://publications",
    {
      title: "Publications (JSON)",
      description: "All publications, patents, book chapters, thesis, and talks.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(content.publications, null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "essay",
    new ResourceTemplate("jthomas://essays/{slug}", {
      list: async () => ({
        resources: content.essays.map((e) => ({
          uri: `jthomas://essays/${e.slug}`,
          name: `essay/${e.slug}`,
          title: e.title,
          description: e.summary,
          mimeType: "text/markdown",
        })),
      }),
    }),
    {
      title: "Essay",
      description: "Full text of an essay by slug.",
      mimeType: "text/markdown",
    },
    async (uri, vars) => {
      const slugRaw = vars["slug"];
      const slug = Array.isArray(slugRaw) ? slugRaw[0] : slugRaw;
      const essay = content.essays.find((e) => e.slug === slug);
      if (!essay) {
        throw new Error(
          `No essay with slug '${slug}'. Available: ${content.essays.map((e) => e.slug).join(", ")}`,
        );
      }
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: essayToMarkdown(essay),
          },
        ],
      };
    },
  );
}
