import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpAgent } from "agents/mcp";
import contentJson from "./content/content.json";
import type { Content } from "./content/types.js";
import { registerTools } from "./tools.js";
import { registerResources } from "./resources.js";

const content = contentJson as Content;
const VERSION = "0.1.0";
const SERVER_NAME = "jthomas-site";

export class JthomasSiteMCP extends McpAgent {
  override server = new McpServer({ name: SERVER_NAME, version: VERSION });

  override async init(): Promise<void> {
    registerTools(this.server, content);
    registerResources(this.server, content);
  }
}

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "MCP-Session-Id, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function healthResponse(): Response {
  const body = {
    name: SERVER_NAME,
    version: VERSION,
    description: "MCP server exposing content from https://jthomas.site",
    transports: {
      streamable_http: "/mcp",
      sse_legacy: "/sse",
    },
    tools: [
      "search_essays",
      "get_essay",
      "list_publications",
      "search_publications",
      "get_bio",
      "get_work_experience",
      "get_consulting_info",
    ],
    resources: [
      "jthomas://about",
      "jthomas://cv",
      "jthomas://publications",
      "jthomas://essays/{slug}",
    ],
    essays_indexed: content.essays.length,
    publications_indexed: content.publications.length,
    content_generated_at: content.generated_at,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

export interface Env {
  MCP_OBJECT: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "") {
      return healthResponse();
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/mcp/")) {
      const handler = JthomasSiteMCP.serve("/mcp");
      return withCors(await handler.fetch(request, env, ctx));
    }

    if (url.pathname === "/sse" || url.pathname.startsWith("/sse/")) {
      const handler = JthomasSiteMCP.serveSSE("/sse");
      return withCors(await handler.fetch(request, env, ctx));
    }

    return new Response("Not found", { status: 404, headers: CORS_HEADERS });
  },
} satisfies ExportedHandler<Env>;
