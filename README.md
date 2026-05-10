# mcp-jthomas

A Model Context Protocol (MCP) server that exposes content from [jthomas.site](https://jthomas.site) — essays, publications, bio, work history, and consulting info — as MCP tools and resources. Hosted on Cloudflare Workers, addressable at `mcp.jthomas.site`.

Built on Cloudflare's `agents` SDK (`McpAgent`), which wraps the official `@modelcontextprotocol/sdk` for Workers and provides Streamable HTTP transport via Durable Objects.

## What's exposed

### Tools (7)

| Tool | Purpose |
|---|---|
| `search_essays` | Full-text keyword search across essays. Returns title, date, url, tags, snippet. |
| `get_essay` | Full text of one essay by slug. |
| `list_publications` | All publications, patents, book chapters, thesis, talks. |
| `search_publications` | Search publications by topic, venue, year, coauthor. |
| `get_bio` | Short or long bio. |
| `get_work_experience` | Reverse-chronological work history. |
| `get_consulting_info` | Consulting topics + how to reach. |

### Resources (4)

- `jthomas://about` — long-form bio (markdown)
- `jthomas://cv` — structured CV (JSON: identity, work, education, publications, service)
- `jthomas://publications` — publications only (JSON)
- `jthomas://essays/{slug}` — full essay text (markdown). Use the resource list to discover slugs.

### Health endpoint

`GET https://mcp.jthomas.site/` returns a JSON summary (server name, version, tool list, resource list, content timestamp).

## Architecture

- **Runtime:** Cloudflare Worker, TypeScript strict mode.
- **MCP transport:** Streamable HTTP at `/mcp`; legacy SSE at `/sse` for older clients.
- **Sessions:** SQLite-backed Durable Object (`JthomasSiteMCP`), free-tier eligible. Required by `McpAgent`.
- **Content:** Scraped from `jthomas.site` at build time and embedded as a typed TypeScript module (`src/content/content.json`). No per-request HTML parsing — redeploy to refresh.
- **Auth:** None. All content is public.

## Local development

Requires Node 20+ and a Cloudflare account.

```bash
npm install --legacy-peer-deps
npm run build:content   # scrape live site → src/content/content.json
npm test                # vitest smoke tests against the parsed content
npm run dev             # wrangler dev — local Worker on http://localhost:8787
```

Once running locally, point an MCP inspector at `http://localhost:8787/mcp`.

## Deployment

```bash
wrangler login          # one-time
npm run deploy          # rebuilds content.json then `wrangler deploy`
```

The Worker route binding (`mcp.jthomas.site/*`) and Durable Object class (`JthomasSiteMCP`) are declared in `wrangler.toml`. The DNS record (proxied AAAA for `mcp.jthomas.site`) is managed in Cloudflare.

## Adding to Claude Desktop

Open `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or the equivalent on your platform, and add:

```json
{
  "mcpServers": {
    "jthomas-site": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mcp.jthomas.site/mcp"
      ]
    }
  }
}
```

Restart Claude Desktop. The seven tools should appear under the MCP icon.

For Cursor, ChatGPT, or any other MCP client, point it at the same URL and pick whichever transport that client supports (`/mcp` for Streamable HTTP, `/sse` for legacy SSE).

## Refreshing content

When you publish a new essay or update the homepage, redeploy:

```bash
npm run deploy
```

This re-runs `build:content` (rescraping the live site) and pushes a new Worker version. There is no automatic refresh — content is baked in at deploy time.

## Project layout

```
src/
  index.ts            # Worker entrypoint + Durable Object class
  tools.ts            # 7 MCP tools
  resources.ts        # 4 resource handlers
  search.ts           # Keyword scorer (title 3×, tags 2×, summary 2×, body 1×)
  content/
    build.ts          # Scraper (Node, run via tsx)
    content.json      # Generated, committed
    types.ts          # Content types
test/
  smoke.test.ts       # One assertion per tool
wrangler.toml
```

## Why `agents` instead of raw `@modelcontextprotocol/sdk`?

The official SDK's `StreamableHTTPServerTransport` is shaped around Node's `http` module. Cloudflare's `agents` SDK wraps it in `McpAgent`, a Durable Object subclass that provides Streamable HTTP and SSE transports natively for the Workers runtime, with per-session state. As of May 2026 it is the actively templated and recommended path for remote MCP on Workers.
