# Confluence API Mapping

This reference is distilled from `/Users/super/Desktop/workspace/tools/mcp-confluence`.

## MCP tools

The source MCP server exposes these tools:

| Tool | Purpose | Arguments |
|------|---------|-----------|
| `search_pages` | Keyword search through CQL text query | `query`, optional `limit` |
| `get_page` | Read a page by ID | `pageId` |
| `get_page_by_title` | Read the first page matching a title | `title`, optional `spaceKey` |
| `get_spaces` | List spaces | optional `limit` |
| `search_with_cql` | Run advanced CQL | `cql`, optional `limit` |

## REST endpoints

The source client uses these Confluence REST API paths:

| Capability | Method | Path |
|------------|--------|------|
| Search pages | `GET` | `/rest/api/content/search?cql=type=page AND text ~ "<query>"&limit=<limit>&expand=body.storage,version,space` |
| Search with CQL | `GET` | `/rest/api/content/search?cql=<cql>&limit=<limit>&expand=body.storage,version,space` |
| Get page | `GET` | `/rest/api/content/<pageId>?expand=body.storage,version,space,ancestors` |
| Get by title | `GET` | `/rest/api/content?title=<title>&spaceKey=<spaceKey>&expand=body.storage,version,space` |
| Get spaces | `GET` | `/rest/api/space?limit=<limit>` |
| Create page | `POST` | `/rest/api/content` |
| Update page | `PUT` | `/rest/api/content/<pageId>` |
| List attachments | `GET` | `/rest/api/content/<pageId>/child/attachment?limit=200` |
| Upload attachment | `POST` | `/rest/api/content/<pageId>/child/attachment` |

## Returned fields

Useful page fields:

- `id`
- `type`
- `status`
- `title`
- `space.key`
- `space.name`
- `version.number`
- `version.when`
- `version.by.displayName`
- `body.storage.value`
- `ancestors`
- `_links.webui`

## CQL examples

```text
type=page AND space=DEV
type=page AND space=DEV AND title ~ "API"
type=page AND text ~ "认证"
type=page AND lastModified >= now("-7d")
```

The local CLI escapes user-provided search text before building `type=page AND text ~ "<query>"`. Prefer `search --spaceKey <key> --query <text>` when the target space is known; use raw `cql` only when the user needs advanced CQL.

## Response handling guidance

- Prefer returning compact metadata first: `id`, `title`, `space`, `version`, `url`.
- Load `body.storage.value` only when the user asks for content or summary.
- Treat storage body as HTML-like Confluence storage format.
- For create/update, send full Confluence storage HTML as `body.storage.value`.
- For update, read the current page first and require the caller to pass the current `version.number`; the CLI defaults to dry-run and must not send `PUT` unless the user has reviewed the dry-run summary, explicitly confirmed in the current turn, and `--confirmUpdate` is present. Even then, the CLI requires interactive confirmation by typing `UPDATE <pageId> <version>` before sending `PUT`. When confirmed, send `version.number + 1` in the update payload.
- For copy, create a new page from the source storage body and optionally copy attachments by download/upload when native copy API is unavailable.
