# CF/Confluence Auth

## Local-only storage

Do not commit CF or Confluence credentials. Store them in the consuming project:

```text
skills/cf-agent-tools/.local/cf.env
```

You can also pass a custom file with:

```bash
node scripts/cf-confluence.mjs spaces --env /absolute/path/to/cf.env
```

## Local token generation

The preferred flow is to let the user run the CLI locally and enter credentials in their own terminal. Do not ask the user to paste usernames, passwords, or tokens into chat.

```bash
node scripts/cf-confluence.mjs token --url "https://confluence.example.com/pages/viewpage.action?pageId=123456"
```

What it does:

- prompts for CF username
- prompts for CF password with no echo
- builds a local Basic auth token from `username:password`
- verifies the username/password-derived token against the Confluence REST API before writing anything
- writes `CONFLUENCE_BASE_URL` and `CONFLUENCE_BASIC_TOKEN` to `skills/cf-agent-tools/.local/cf.env`
- restores terminal input state and exits the interactive prompt flow

`--url` can be a base URL or page URL. Page URLs with context paths such as `/confluence/pages/...` or Atlassian Cloud `/wiki/spaces/.../pages/<id>/...` are normalized to the correct API base URL before verification.

The token is printed by default as `CONFLUENCE_BASIC_TOKEN=...` so the user can store it locally. Pass `--noPrintToken` to suppress printing. It is still sensitive and must stay local.

If the CF network is slow, increase verification timeout:

```bash
node scripts/cf-confluence.mjs token --url "https://confluence.example.com/pages/viewpage.action?pageId=123456" --verifyTimeoutMs 30000
```

## Supported auth modes

The CLI chooses auth in this order:

1. Cookie: `CONFLUENCE_COOKIE` or `CF_COOKIE`
2. Bearer token: `CONFLUENCE_BEARER_TOKEN` or `CF_TOKEN`
3. Basic token: `CONFLUENCE_BASIC_TOKEN` or `CF_BASIC_TOKEN`
4. Basic auth: username plus token/password

## Basic auth

Use the `token` command for standard Confluence Server or Data Center API access:

```bash
node scripts/cf-confluence.mjs token --url "https://confluence.example.com/pages/viewpage.action?pageId=123456"
```

It stores:

```bash
CONFLUENCE_BASE_URL=https://confluence.example.com
CONFLUENCE_BASIC_TOKEN=base64-encoded-username-password
```

Manual username plus token/password variables are still supported when users manage the env file themselves:

```bash
CONFLUENCE_USERNAME=your-username-or-email
CONFLUENCE_API_TOKEN=your-api-token-or-password
```

The env parser accepts plain `KEY=value`, `export KEY=value`, and values wrapped in single or double quotes.

## Bearer token

Use this when the CF environment issues an app token or access token.

```bash
CF_BASE_URL=https://confluence.example.com
CF_TOKEN=your-token
CF_TOKEN_PREFIX=Bearer
```

`CF_TOKEN_PREFIX` defaults to `Bearer`.

## Cookie

Use this when the intranet relies on browser SSO and no stable API token is available.

```bash
CF_BASE_URL=https://confluence.example.com
CF_COOKIE=SESSION=...; other_cookie=...
```

Cookie mode is useful for read-only diagnosis, but avoid long-lived cookie storage. Refresh it manually when the session expires.

## Troubleshooting

- `401`: credentials are missing, expired, or the wrong auth mode is being used.
- `403`: credentials are valid but lack space/page permission.
- `404`: page ID/path is wrong or hidden by permission rules.
- Empty search results: narrow or rewrite the CQL; verify the target space key.

## Image listing

To list images referenced by a page without dumping the full storage body:

```bash
node scripts/cf-confluence.mjs images --id 123456
```

The command extracts Confluence storage `<ac:image>` blocks and returns filename, dimensions when present, download URL, and nearby text context.
