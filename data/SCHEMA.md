# Data files: format and rules

One JSON file per app in `data/apps/<slug>.json`. One per assistant in `data/assistants/<id>.json`.
Check a file with:

```
node tools/validate.mjs data/apps/<slug>.json
```

The build refuses any file that fails this check.

## The rules (they are the point of the site)

1. **Nothing from memory.** Every step, capability, access fact and fix must come from a page you opened and read today: the vendor's official docs, or the connector maker's own README. MCP changes fast; what you remember is probably out of date. If you could not open a page, you do not have the fact.
2. **Every block carries its source**: `{"url": "<the exact page you read it on>", "read": "YYYY-MM-DD"}`. The URL must be the page itself, not the site's home page, and it must open (returns 200) for a normal visitor.
3. **Steps are the vendor's steps, in plain short words.** Keep the order, the menu names, the button names and every value exactly as the doc gives them. Rephrase the sentences; do not copy paragraphs. Commands and config blocks go in `code`, copied exactly (they are instructions, they must be exact).
4. **Do not fill gaps.** If the vendor's docs give steps for Claude and Cursor only, write those two blocks only. Do not write a ChatGPT block by adapting them. The site adds a general "how this assistant adds any connector" link by itself.
5. **No safety verdicts.** Never say a connector is safe, unsafe, risky, secure, insecure, trusted, malicious or dangerous. Say what access it asks for, as a fact. The validator rejects those words.
6. **Official or community, never mixed up.** `official` = made and published by the app's own company (their docs, their GitHub organisation, their domain). Everything else is `community`, including well-known ones. If you cannot tell, it is `community`.
7. **No page without substance.** If you cannot verify (a) at least one working connector, (b) steps for at least one assistant and (c) at least 3 things the connector can do, set `"status": "dropped"` with a `dropReason`.
8. Plain words, short sentences, no em dashes, no marketing words. A reader who is not a developer must be able to follow.
9. App names are plain words. No logos, no trademark symbols.

## App file

```json
{
  "slug": "acme-notes",
  "name": "Acme Notes",
  "status": "ok",
  "jobs": ["notes-docs"],
  "about": "Acme Notes is a note-taking app for teams.",
  "summary": "Once connected, your assistant can search your Acme notebooks, read pages and write new ones for you.",
  "connectors": [
    {
      "id": "acme-notes-official",
      "name": "Acme Notes MCP",
      "kind": "official",
      "maker": "Acme Inc.",
      "type": "hosted",
      "url": "https://mcp.acme.example/mcp",
      "altUrls": [{ "url": "https://mcp.acme.example/sse", "note": "Older SSE address, for assistants that cannot use the main one." }],
      "transport": "http",
      "auth": "oauth",
      "authNote": "You sign in with your Acme account in the browser and pick the workspace to share.",
      "docs": "https://docs.acme.example/mcp",
      "stage": "ga",
      "cost": "Works on every Acme plan, including free.",
      "source": { "url": "https://docs.acme.example/mcp", "read": "2026-12-13" }
    },
    {
      "id": "acme-notes-local",
      "name": "acme-notes-mcp-server",
      "kind": "official",
      "maker": "Acme Inc.",
      "type": "package",
      "package": { "registry": "npm", "name": "@acme/notes-mcp-server" },
      "repo": "https://github.com/acme/notes-mcp-server",
      "transport": "stdio",
      "auth": "token",
      "authNote": "Needs an integration token you create in Acme settings.",
      "docs": "https://github.com/acme/notes-mcp-server",
      "stage": "ga",
      "source": { "url": "https://github.com/acme/notes-mcp-server", "read": "2026-12-13" }
    }
  ],
  "can": {
    "items": ["Search across pages and databases", "Read a page", "Create a page", "Add a comment"],
    "source": { "url": "https://docs.acme.example/mcp/tools", "read": "2026-12-13" }
  },
  "tools": {
    "items": [{ "name": "search", "does": "Finds pages and databases by keyword." }],
    "source": { "url": "https://docs.acme.example/mcp/tools", "read": "2026-12-13" }
  },
  "access": {
    "items": [
      "You sign in with your own Acme account. The assistant can see and change what your account can.",
      "You choose which workspace to share during sign-in."
    ],
    "source": { "url": "https://docs.acme.example/mcp/permissions", "read": "2026-12-13" }
  },
  "steps": [
    {
      "assistant": "claude",
      "connector": "acme-notes-official",
      "label": "vendor-docs",
      "needs": "A paid Claude plan, the doc says.",
      "steps": [
        { "text": "Open Settings, then Connectors." },
        { "text": "Choose Add custom connector and paste this address.", "code": "https://mcp.acme.example/mcp", "lang": "text" },
        { "text": "Sign in to Acme when the browser window opens and choose the workspace." }
      ],
      "source": { "url": "https://docs.acme.example/mcp/claude", "read": "2026-12-13" }
    },
    {
      "assistant": "cursor",
      "connector": "acme-notes-official",
      "label": "vendor-docs",
      "steps": [
        { "text": "Open `.cursor/mcp.json` in your project (create it if missing) and add this.", "code": "{\n  \"mcpServers\": {\n    \"acme\": { \"url\": \"https://mcp.acme.example/mcp\" }\n  }\n}", "lang": "json" },
        { "text": "Restart Cursor and approve the sign-in." }
      ],
      "source": { "url": "https://docs.acme.example/mcp/cursor", "read": "2026-12-13" }
    }
  ],
  "fixes": [
    {
      "problem": "The sign-in window never opens.",
      "fix": "Remove the connector, add it again and allow pop-ups for the assistant.",
      "source": { "url": "https://docs.acme.example/mcp/troubleshooting", "read": "2026-12-13" }
    }
  ],
  "prompts": {
    "items": ["Find my notes from last week's planning meeting and list the open tasks."],
    "source": { "url": "https://docs.acme.example/mcp", "read": "2026-12-13" }
  },
  "limits": {
    "items": ["180 requests a minute per user."],
    "source": { "url": "https://docs.acme.example/mcp/limits", "read": "2026-12-13" }
  },
  "notes": "Free text for the editor. Not shown on the site. Say what you could not verify."
}
```

Field notes:

- `jobs`: one or two of `marketing`, `online-stores`, `sales-support`, `notes-docs`, `code-data`.
- `connectors[].type`:
  - `hosted`: the reader pastes a URL. `url` is that exact URL.
  - `package`: the reader runs it on their own computer (npm, PyPI, Docker, or a GitHub repo). Give `package` and/or `repo`. `repo` is `https://github.com/<owner>/<repo>` with nothing after it.
  - `builtin`: a connector that ships inside one assistant (for example a "Gmail" switch inside the assistant's own settings). Add `"assistant": "claude"` (or `chatgpt`, ...). Its `docs` is the assistant maker's help page.
- `connectors[].perAccount`: set `true` on a hosted connector whose address is different for each account (it has a placeholder such as `{store}` or `<account_url>`). The nightly check skips the address and the page says so. The validator asks for it when the URL has braces or an example host.
- `connectors[].stage`: `ga`, `beta`, `preview`, `deprecated` or `unknown`, as the docs say. Add `stageNote` if the doc says more (for example "archived, use the hosted one").
- `connectors[].cost`: only what the docs say about plans or price. Leave it out if they say nothing.
- `steps[].assistant`: `claude` (Claude web, desktop and phone apps), `claude-code`, `chatgpt`, `cursor`, `vscode` (VS Code with GitHub Copilot). Other assistants are not in version 1: skip them.
- `steps[].label`: always `vendor-docs` unless a person on our team really connected it, then `own-run`.
- `steps[].docsBy`: optional. When the steps come from someone else's docs than the connector maker's (for example the assistant's own page about that app), name them here, so the label reads "Steps from <docsBy>'s docs". Leave out when the source is the maker's own docs.
- `steps[].needs`: plan, role, version or tool that the doc says you need first. Leave out if none.
- `steps[].steps[].text` may use backticks for short inline code. `code` is a copyable block; `lang` is `json`, `bash`, `toml`, `yaml` or `text`.
- `can.items`: 4 to 10 plain things the assistant can do once connected, from the docs' tool list. No developer words where a plain one exists.
- `tools`: optional. The connector's real tool names with one line each. At most 15; pick the main ones.
- `access.items`: what it asks for and what it can reach: sign-in method, scopes or permissions, read-only or read-write, admin approval, where data goes. Facts only.
- `fixes`: 0 to 8, most common first, only ones the vendor's docs (or the maker's README or issue tracker FAQ) really list. No invented fixes.
- `prompts`: optional, example prompts that the vendor's docs give. Not invented ones.
- `limits`: optional, rate limits or plan limits that the docs state.

## Dropped app

```json
{ "slug": "acme-notes", "name": "Acme Notes", "status": "dropped", "dropReason": "No connector found: Acme has no MCP server and the only community one was archived in 2025.", "notes": "Pages opened: ..." }
```

## Assistant file

```json
{
  "id": "cursor",
  "name": "Cursor",
  "maker": "Anysphere",
  "intro": "Two or three plain sentences: what this assistant is and how connectors fit in.",
  "supports": {
    "hosted": true,
    "local": true,
    "note": "What the docs say about which kinds of connector work, on which plans.",
    "source": { "url": "https://...", "read": "2026-12-13" }
  },
  "methods": [
    {
      "title": "Add a hosted connector by URL",
      "type": "hosted",
      "needs": "Plan or role the docs require.",
      "steps": [{ "text": "...", "code": "...", "lang": "json" }],
      "source": { "url": "https://...", "read": "2026-12-13" }
    }
  ],
  "facts": [{ "text": "Config file lives at `~/.cursor/mcp.json`.", "source": { "url": "https://...", "read": "2026-12-13" } }],
  "fixes": [{ "problem": "...", "fix": "...", "source": { "url": "https://...", "read": "2026-12-13" } }]
}
```

`longName` (optional): a longer name for headings when the product was renamed, for example `Cursor (now Grok Build)`.

`methods[].type`: `hosted` (add by URL), `local` (runs on your computer), `directory` (pick from the assistant's own list of ready-made connectors).
