#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import readline from "node:readline";

const DEFAULT_ENV_PATH = "skills/cf-agent-tools/.local/cf.env";
const CONTENT_EXPAND = "body.storage,version,space";
const DEFAULT_VERIFY_TIMEOUT_MS = 15000;

function printHelp() {
  console.log(`CF / Confluence CLI

Usage:
  node /path/to/cf-agent-tools/scripts/cf-confluence.mjs <command> [options]

Commands:
  token [--url <pageUrl>]
  spaces [--limit 10]
  search --query <text> [--spaceKey DEV] [--limit 10]
  read --id <pageId>
  images --id <pageId>
  create --title <title> --spaceKey <key> [--parentId <pageId>] [--bodyFile <path>]
  copy --id <sourcePageId> --title <newTitle> [--parentId <pageId>] [--copyAttachments false]
  update --id <pageId> --version <currentVersion> [--confirmUpdate] [--title <title>] [--bodyFile <path>]
  title --title <pageTitle> [--spaceKey DEV]
  cql --cql <query> [--limit 10]

Options:
  --env <path>             Env file path. Defaults to ${DEFAULT_ENV_PATH}
  --url <url>              CF page or base URL for the token command
  --id <pageId>            Page id for read/images commands
  --title <title>          Page title for title/create/copy/update commands
  --spaceKey <key>         Space key for search/title/create commands
  --parentId <pageId>      Parent page id for create/copy commands
  --bodyFile <path>        UTF-8 file containing Confluence storage HTML for create/update
  --body <html>            Inline Confluence storage HTML for create/update
  --version <num>          Current page version for update command
  --message <text>         Version message for update command
  --confirmUpdate          Start real update flow; still prompts for exact confirmation
  --copyAttachments        Copy source attachments for copy command. Defaults to true
  --noPrintToken           Do not print the generated token for the token command
  --verifyTimeoutMs <num>  Token verification timeout. Defaults to ${DEFAULT_VERIFY_TIMEOUT_MS}
  --json                   Print raw JSON. This is the default output mode.
  --help                   Show help
`);
}

function parseArgs(argv) {
  const [, , command, ...rest] = argv;
  const options = {};

  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token.startsWith("--")) continue;

    const inlineValueIndex = token.indexOf("=");
    if (inlineValueIndex !== -1) {
      const key = token.slice(2, inlineValueIndex);
      options[key] = token.slice(inlineValueIndex + 1);
      continue;
    }

    const key = token.slice(2);
    const next = rest[index + 1];
    if (next && !next.startsWith("--")) {
      options[key] = next;
      index += 1;
    } else {
      options[key] = "true";
    }
  }

  return { command, options };
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return fs.readFileSync(filePath, "utf8").split(/\r?\n/).reduce((acc, line) => {
    const trimmed = line.trim().replace(/^export\s+/, "");
    if (!trimmed || trimmed.startsWith("#")) return acc;
    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return acc;
    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    acc[key] = unquoteEnvValue(value);
    return acc;
  }, {});
}

function unquoteEnvValue(value) {
  if (value.length < 2) return value;
  const quote = value[0];
  if ((quote === "\"" || quote === "'") && value.at(-1) === quote) {
    return value.slice(1, -1);
  }
  return value;
}

function firstValue(env, keys) {
  for (const key of keys) {
    if (env[key]) return env[key];
  }
  return "";
}

function loadConfig(options) {
  const envPath = path.resolve(process.cwd(), options.env || DEFAULT_ENV_PATH);
  const fileEnv = parseEnvFile(envPath);
  const env = { ...process.env, ...fileEnv };

  const baseUrl = normalizeBaseUrl(
    firstValue(env, ["CONFLUENCE_BASE_URL", "CF_BASE_URL"]) || baseUrlFromOption(options.url),
  );
  const username = firstValue(env, ["CONFLUENCE_USERNAME", "CF_USERNAME"]);
  const apiToken = firstValue(env, ["CONFLUENCE_API_TOKEN", "CF_API_TOKEN", "CF_PASSWORD"]);
  const bearerToken = firstValue(env, ["CONFLUENCE_BEARER_TOKEN", "CF_TOKEN"]);
  const basicToken = firstValue(env, ["CONFLUENCE_BASIC_TOKEN", "CF_BASIC_TOKEN"]);
  const tokenPrefix = firstValue(env, ["CONFLUENCE_TOKEN_PREFIX", "CF_TOKEN_PREFIX"]) || "Bearer";
  const cookie = firstValue(env, ["CONFLUENCE_COOKIE", "CF_COOKIE"]);

  if (!baseUrl) {
    throw new Error(`Missing CONFLUENCE_BASE_URL or CF_BASE_URL. Put it in ${envPath}`);
  }

  return { baseUrl, username, apiToken, bearerToken, basicToken, tokenPrefix, cookie };
}

function resolveEnvPath(options) {
  return path.resolve(process.cwd(), options.env || DEFAULT_ENV_PATH);
}

function baseUrlFromOption(urlValue) {
  if (!urlValue) return "";
  try {
    const url = new URL(urlValue);
    if (url.pathname === "/wiki" || url.pathname.startsWith("/wiki/")) {
      return normalizeBaseUrl(`${url.protocol}//${url.host}/wiki`);
    }

    const pathMarkers = [
      "/pages/",
      "/display/",
      "/spaces/",
      "/rest/",
    ];
    const markerIndex = pathMarkers
      .map(marker => url.pathname.indexOf(marker))
      .filter(index => index >= 0)
      .sort((a, b) => a - b)[0];
    const basePath = markerIndex === undefined ? url.pathname : url.pathname.slice(0, markerIndex);
    return normalizeBaseUrl(`${url.protocol}//${url.host}${basePath}`);
  } catch {
    return "";
  }
}

function normalizeBaseUrl(value) {
  return value ? value.replace(/\/+$/, "") : "";
}

function buildHeaders(config) {
  const headers = { Accept: "application/json" };

  if (config.cookie) {
    headers.Cookie = config.cookie;
    return headers;
  }

  if (config.bearerToken) {
    headers.Authorization = `${config.tokenPrefix} ${config.bearerToken}`.trim();
    return headers;
  }

  if (config.basicToken) {
    headers.Authorization = `Basic ${config.basicToken}`;
    return headers;
  }

  if (config.username && config.apiToken) {
    const auth = Buffer.from(`${config.username}:${config.apiToken}`).toString("base64");
    headers.Authorization = `Basic ${auth}`;
    return headers;
  }

  throw new Error("Missing auth. Provide cookie, bearer token, basic token, or username plus API token.");
}

function buildUrl(baseUrl, endpointPath, query = {}) {
  const normalizedBaseUrl = `${normalizeBaseUrl(baseUrl)}/`;
  const normalizedEndpointPath = endpointPath.replace(/^\/+/, "");
  const url = new URL(normalizedEndpointPath, normalizedBaseUrl);
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  return url;
}

function required(options, key, command) {
  if (!options[key]) {
    throw new Error(`Missing --${key} for ${command}`);
  }
  return options[key];
}

function boolOption(options, key, defaultValue = false) {
  if (options[key] === undefined) return defaultValue;
  return options[key] !== "false";
}

function positiveIntegerOption(options, key, defaultValue) {
  const value = Number(options[key] || defaultValue);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`--${key} must be a positive integer`);
  }
  return value;
}

function updateConfirmationPhrase(pageId, version) {
  return `UPDATE ${pageId} ${version}`;
}

function endpointFor(command, options) {
  const limit = positiveIntegerOption(options, "limit", 10);

  switch (command) {
    case "spaces":
      return build => build("/rest/api/space", { limit });
    case "search": {
      const query = required(options, "query", command);
      const clauses = ["type=page", `text ~ "${escapeCqlString(query)}"`];
      if (options.spaceKey) {
        clauses.push(`space=${cqlValue(options.spaceKey)}`);
      }
      return build => build("/rest/api/content/search", {
        cql: clauses.join(" AND "),
        limit,
        expand: CONTENT_EXPAND,
      });
    }
    case "read": {
      const id = required(options, "id", command);
      return build => build(`/rest/api/content/${encodeURIComponent(id)}`, {
        expand: `${CONTENT_EXPAND},ancestors`,
      });
    }
    case "images": {
      const id = required(options, "id", command);
      return build => build(`/rest/api/content/${encodeURIComponent(id)}`, {
        expand: "body.storage,version,space",
      });
    }
    case "title": {
      const title = required(options, "title", command);
      return build => build("/rest/api/content", {
        title,
        spaceKey: options.spaceKey,
        expand: CONTENT_EXPAND,
      });
    }
    case "cql": {
      const cql = required(options, "cql", command);
      return build => build("/rest/api/content/search", {
        cql,
        limit,
        expand: CONTENT_EXPAND,
      });
    }
    default:
      throw new Error(`Unsupported command: ${command}`);
  }
}

async function requestJson(url, headers) {
  const response = await fetch(url, { headers });
  const text = await response.text();
  let data = text;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  const result = {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    url: url.toString(),
    data,
  };

  if (!response.ok) {
    throw new Error(JSON.stringify(result, null, 2));
  }

  return result;
}

function pageIdFromUrl(urlValue) {
  if (!urlValue) return "";
  try {
    const url = new URL(urlValue);
    const queryPageId = url.searchParams.get("pageId");
    if (queryPageId) return queryPageId;
    return url.pathname.match(/\/pages\/(\d+)/)?.[1] || "";
  } catch {
    return "";
  }
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'");
}

function stripStorageTags(value) {
  return decodeHtmlEntities(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function attrValue(tag, name) {
  const match = tag.match(new RegExp(`${name}="([^"]*)"`, "i"));
  return match ? decodeHtmlEntities(match[1]) : "";
}

function nearestTextBefore(storageValue, index) {
  const before = storageValue.slice(0, index);
  const blocks = [...before.matchAll(/<(h[1-6]|p|li)[^>]*>([\s\S]*?)<\/\1>/gi)];
  const latest = blocks.at(-1);
  return latest ? stripStorageTags(latest[2]) : "";
}

function extractStorageImages(storageValue, pageId, baseUrl) {
  const images = [];
  const imagePattern = /<ac:image\b([^>]*)>([\s\S]*?)<\/ac:image>/gi;

  for (const match of storageValue.matchAll(imagePattern)) {
    const [, imageAttrs, imageBody] = match;
    const attachmentMatch = imageBody.match(/<ri:attachment\b([^>]*)\/?>/i);
    const attachmentAttrs = attachmentMatch ? attachmentMatch[1] : "";
    const filename = attrValue(attachmentAttrs, "ri:filename");
    const image = {
      index: images.length + 1,
      filename,
      height: attrValue(imageAttrs, "ac:height"),
      width: attrValue(imageAttrs, "ac:width"),
      thumbnail: attrValue(imageAttrs, "ac:thumbnail"),
      context: nearestTextBefore(storageValue, match.index),
    };

    if (filename) {
      image.downloadUrl = `${baseUrl}/download/attachments/${encodeURIComponent(pageId)}/${encodeURIComponent(filename)}`;
    }

    images.push(image);
  }

  return images;
}

function escapeCqlString(value) {
  return value.replaceAll("\\", "\\\\").replaceAll("\"", "\\\"");
}

function cqlValue(value) {
  return /^[A-Za-z0-9_-]+$/.test(value) ? value : `"${escapeCqlString(value)}"`;
}

function webUrl(config, page) {
  return page?._links?.webui ? `${config.baseUrl}${page._links.webui}` : "";
}

function pageSummary(config, page) {
  return {
    id: page.id,
    title: page.title,
    space: page.space?.key,
    version: page.version?.number,
    updated: page.version?.when,
    url: webUrl(config, page),
  };
}

function createHeaders(headers) {
  return {
    ...headers,
    "Content-Type": "application/json",
  };
}

function bodyFromOptions(options) {
  if (options.bodyFile) {
    return fs.readFileSync(path.resolve(process.cwd(), options.bodyFile), "utf8");
  }
  if (options.body !== undefined) {
    return options.body;
  }
  return "<p></p>";
}

function hasBodyInput(options) {
  return options.body !== undefined || options.bodyFile !== undefined;
}

async function requestJsonWithOptions(url, fetchOptions = {}) {
  const response = await fetch(url, fetchOptions);
  const text = await response.text();
  let data = text;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    throw new Error(JSON.stringify({
      ok: false,
      status: response.status,
      statusText: response.statusText,
      url: url.toString(),
      data,
    }, null, 2));
  }

  return data;
}

async function readPage(config, headers, pageId, expand = "body.storage,version,space,ancestors") {
  const url = buildUrl(config.baseUrl, `/rest/api/content/${encodeURIComponent(pageId)}`, { expand });
  return requestJsonWithOptions(url, { headers });
}

async function findPagesByExactTitle(config, headers, spaceKey, title) {
  const cql = `type=page AND space=${cqlValue(spaceKey)} AND title="${escapeCqlString(title)}"`;
  const url = buildUrl(config.baseUrl, "/rest/api/content/search", {
    cql,
    limit: 10,
    expand: "version,space",
  });
  const data = await requestJsonWithOptions(url, { headers });
  return data.results || [];
}

async function createPage(config, headers, { title, spaceKey, parentId, body }) {
  const payload = {
    type: "page",
    title,
    space: { key: spaceKey },
    body: {
      storage: {
        value: body,
        representation: "storage",
      },
    },
  };

  if (parentId) {
    payload.ancestors = [{ id: parentId }];
  }

  return requestJsonWithOptions(buildUrl(config.baseUrl, "/rest/api/content"), {
    method: "POST",
    headers: createHeaders(headers),
    body: JSON.stringify(payload),
  });
}

async function updatePage(config, headers, { id, title, spaceKey, body, nextVersion, message }) {
  const payload = {
    id,
    type: "page",
    title,
    space: { key: spaceKey },
    version: {
      number: nextVersion,
      minorEdit: false,
    },
    body: {
      storage: {
        value: body,
        representation: "storage",
      },
    },
  };

  if (message) {
    payload.version.message = message;
  }

  return requestJsonWithOptions(buildUrl(config.baseUrl, `/rest/api/content/${encodeURIComponent(id)}`), {
    method: "PUT",
    headers: createHeaders(headers),
    body: JSON.stringify(payload),
  });
}

async function listAttachments(config, headers, pageId) {
  const url = buildUrl(config.baseUrl, `/rest/api/content/${encodeURIComponent(pageId)}/child/attachment`, {
    limit: 200,
  });
  const data = await requestJsonWithOptions(url, { headers });
  return data.results || [];
}

async function copyAttachment(config, headers, sourcePageId, targetPageId, attachment) {
  const downloadUrl = new URL(attachment._links.download, config.baseUrl);
  const downloadResponse = await fetch(downloadUrl, { headers });

  if (!downloadResponse.ok) {
    throw new Error(`download failed ${downloadResponse.status}`);
  }

  const bytes = await downloadResponse.arrayBuffer();
  const form = new FormData();
  form.append("file", new Blob([bytes], {
    type: attachment.metadata?.mediaType || "application/octet-stream",
  }), attachment.title);
  form.append("minorEdit", "true");
  form.append("comment", `Copied from page ${sourcePageId}`);

  const uploadUrl = buildUrl(config.baseUrl, `/rest/api/content/${encodeURIComponent(targetPageId)}/child/attachment`);
  const uploadHeaders = {
    ...headers,
    "X-Atlassian-Token": "no-check",
  };
  delete uploadHeaders.Accept;

  return requestJsonWithOptions(uploadUrl, {
    method: "POST",
    headers: uploadHeaders,
    body: form,
  });
}

async function runCreate(config, headers, options) {
  const title = required(options, "title", "create");
  const spaceKey = required(options, "spaceKey", "create");
  const body = bodyFromOptions(options);
  const existing = await findPagesByExactTitle(config, headers, spaceKey, title);

  if (existing.length > 0) {
    throw new Error(JSON.stringify({
      error: "Target title already exists in space",
      existing: existing.map(page => pageSummary(config, page)),
    }, null, 2));
  }

  const created = await createPage(config, headers, {
    title,
    spaceKey,
    parentId: options.parentId,
    body,
  });

  console.log(JSON.stringify({
    created: pageSummary(config, created),
    parentId: options.parentId || "",
  }, null, 2));
}

async function runCopy(config, headers, options) {
  const sourceId = required(options, "id", "copy");
  const title = required(options, "title", "copy");
  const source = await readPage(config, headers, sourceId);
  const parentId = options.parentId || source.ancestors?.at(-1)?.id || "";
  const existing = await findPagesByExactTitle(config, headers, source.space.key, title);

  if (existing.length > 0) {
    throw new Error(JSON.stringify({
      error: "Target title already exists in space",
      existing: existing.map(page => pageSummary(config, page)),
    }, null, 2));
  }

  const created = await createPage(config, headers, {
    title,
    spaceKey: source.space.key,
    parentId,
    body: source.body.storage.value,
  });

  const copied = [];
  const failed = [];

  if (boolOption(options, "copyAttachments", true)) {
    const attachments = await listAttachments(config, headers, sourceId);

    for (const attachment of attachments) {
      try {
        const upload = await copyAttachment(config, headers, sourceId, created.id, attachment);
        copied.push({
          title: attachment.title,
          id: upload?.results?.[0]?.id || upload?.id || "",
        });
      } catch (error) {
        failed.push({
          title: attachment.title,
          error: error.message,
        });
      }
    }
  }

  console.log(JSON.stringify({
    created: {
      ...pageSummary(config, created),
      parentId,
    },
    source: pageSummary(config, source),
    attachments: {
      copied,
      failed,
    },
  }, null, 2));
}

async function runUpdate(config, headers, options) {
  const id = required(options, "id", "update");
  const expectedVersion = Number(required(options, "version", "update"));

  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw new Error("--version must be a positive integer");
  }

  if (options.title === undefined && options.body === undefined && options.bodyFile === undefined) {
    throw new Error("update requires at least one of --title, --body, or --bodyFile");
  }

  const current = await readPage(config, headers, id);

  if (current.version.number !== expectedVersion) {
    throw new Error(JSON.stringify({
      error: "Version conflict",
      expectedVersion,
      current: pageSummary(config, current),
      hint: "Read the page again and retry with the latest --version.",
    }, null, 2));
  }

  const hasTitleChange = options.title !== undefined && options.title !== current.title;
  const hasBodyChange = hasBodyInput(options);
  const nextTitle = options.title || current.title;
  const nextBody = hasBodyChange ? bodyFromOptions(options) : current.body.storage.value;

  if (!boolOption(options, "confirmUpdate", false)) {
    console.log(JSON.stringify({
      dryRun: true,
      action: "update",
      message: "Update was not executed. Re-run with --confirmUpdate in an interactive terminal after user confirmation.",
      current: pageSummary(config, current),
      requestedVersion: expectedVersion,
      nextVersion: current.version.number + 1,
      changes: {
        title: hasTitleChange ? { from: current.title, to: nextTitle } : null,
        body: hasBodyChange ? {
          source: options.bodyFile ? `file:${path.resolve(process.cwd(), options.bodyFile)}` : "inline",
          currentLength: current.body.storage.value.length,
          nextLength: nextBody.length,
        } : null,
        message: options.message || "",
      },
      confirmation: `Pass --confirmUpdate and type "${updateConfirmationPhrase(id, expectedVersion)}" to execute this update.`,
    }, null, 2));
    return;
  }

  if (!process.stdin.isTTY) {
    throw new Error(
      `Real update requires interactive user confirmation. Re-run in a terminal with --confirmUpdate and type "${updateConfirmationPhrase(id, expectedVersion)}".`,
    );
  }

  const confirmation = await askVisible(
    `Type "${updateConfirmationPhrase(id, expectedVersion)}" to update CF page ${id}: `,
  );

  if (confirmation !== updateConfirmationPhrase(id, expectedVersion)) {
    throw new Error("Update cancelled: confirmation phrase did not match.");
  }

  const updated = await updatePage(config, headers, {
    id,
    title: nextTitle,
    spaceKey: current.space.key,
    body: nextBody,
    nextVersion: current.version.number + 1,
    message: options.message,
  });

  console.log(JSON.stringify({
    updated: pageSummary(config, updated),
    previousVersion: current.version.number,
  }, null, 2));
}

function ensureLocalEnvSafety(envPath) {
  fs.mkdirSync(path.dirname(envPath), { recursive: true });
  const gitignorePath = path.join(path.dirname(envPath), ".gitignore");

  if (!fs.existsSync(gitignorePath)) {
    fs.writeFileSync(gitignorePath, "*\n!.gitignore\n");
  }
}

function upsertEnvValue(envPath, key, value) {
  ensureLocalEnvSafety(envPath);
  const lines = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
  let replaced = false;
  const nextLines = lines.map(line => {
    if (line.startsWith(`${key}=`) || line.startsWith(`# ${key}=`)) {
      replaced = true;
      return `${key}=${value}`;
    }
    return line;
  });

  if (!replaced) {
    if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== "") {
      nextLines.push("");
    }
    nextLines.push(`${key}=${value}`);
  }

  fs.writeFileSync(envPath, nextLines.join("\n").replace(/\n*$/, "\n"));
}

function deleteEnvValues(envPath, keys) {
  if (!fs.existsSync(envPath)) return;
  const keySet = new Set(keys);
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  const nextLines = lines.filter(line => {
    const trimmed = line.trimStart();
    if (!trimmed || trimmed.startsWith("#")) return true;
    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) return true;
    return !keySet.has(trimmed.slice(0, separatorIndex).trim());
  });
  fs.writeFileSync(envPath, nextLines.join("\n").replace(/\n*$/, "\n"));
}

function askVisible(question) {
  if (!process.stdin.isTTY) {
    throw new Error(`Cannot prompt for ${question.trim()} without an interactive terminal.`);
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question) {
  if (!process.stdin.isTTY) {
    throw new Error(`Cannot prompt for ${question.trim()} without an interactive terminal.`);
  }

  return new Promise(resolve => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    const previousRawMode = stdin.isRaw;
    let value = "";
    let settled = false;

    function cleanup() {
      stdin.off("data", onData);
      stdin.setRawMode(previousRawMode);
      stdin.pause();
      stdout.write("\n");
    }

    function done(nextValue) {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(nextValue);
    }

    function onData(chunk) {
      const text = String(chunk);
      for (const char of text) {
        if (char === "\u0003") {
          cleanup();
          process.exit(130);
        }
        if (char === "\r" || char === "\n" || char === "\u0004") {
          done(value);
          return;
        }
        if (char === "\u007f") {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    }

    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

function closeInteractiveInput() {
  if (process.stdin.isTTY) {
    if (process.stdin.isRaw) {
      process.stdin.setRawMode(false);
    }
  }
  process.stdin.pause();
}

function buildVerificationUrl(config, options) {
  const pageId = options.id || pageIdFromUrl(options.url);
  return pageId
    ? buildUrl(config.baseUrl, `/rest/api/content/${encodeURIComponent(pageId)}`, { expand: "version,space" })
    : buildUrl(config.baseUrl, "/rest/api/space", { limit: 1 });
}

async function verifyAuthHeaders(config, headers, options) {
  const verifyUrl = buildVerificationUrl(config, options);
  const timeoutMs = Number(options.verifyTimeoutMs || DEFAULT_VERIFY_TIMEOUT_MS);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(verifyUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...headers,
      },
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`CF credential verification timed out after ${timeoutMs}ms: ${verifyUrl}`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  return {
    ok: response.ok,
    status: response.status,
    statusText: response.statusText,
    url: verifyUrl.toString(),
  };
}

function describeVerificationFailure(verification) {
  if (verification.status === 401) {
    return "credentials are invalid or expired";
  }
  if (verification.status === 403) {
    return "credentials are valid but do not have access to this page or space";
  }
  if (verification.status === 404) {
    return "page was not found or is hidden by permissions";
  }
  return "Confluence rejected the verification request";
}

async function runToken(config, options) {
  try {
    const envPath = resolveEnvPath(options);
    const username = await askVisible("CF username: ");
    const password = await askHidden("CF password: ");

    if (!username || !password) {
      throw new Error("Username and password are required.");
    }

    const basicToken = Buffer.from(`${username}:${password}`).toString("base64");
    const verification = await verifyAuthHeaders(config, {
      Authorization: `Basic ${basicToken}`,
    }, options);

    if (!verification.ok) {
      throw new Error(
        `Could not verify CF credentials: ${verification.status} ${verification.statusText} (${describeVerificationFailure(verification)})`,
      );
    }

    ensureLocalEnvSafety(envPath);
    deleteEnvValues(envPath, [
      "CONFLUENCE_COOKIE",
      "CF_COOKIE",
      "CONFLUENCE_BEARER_TOKEN",
      "CF_TOKEN",
    ]);
    upsertEnvValue(envPath, "CONFLUENCE_BASE_URL", config.baseUrl);
    upsertEnvValue(envPath, "CONFLUENCE_BASIC_TOKEN", basicToken);

    console.log(`Verified CF username/password with ${verification.url}`);
    console.log(`Saved CONFLUENCE_BASIC_TOKEN to ${envPath}`);
    if (options.noPrintToken !== "true") {
      console.log(`CONFLUENCE_BASIC_TOKEN=${basicToken}`);
    }
    console.log("Token command finished.");
  } finally {
    closeInteractiveInput();
  }
}

async function run() {
  const { command, options } = parseArgs(process.argv);
  if (!command || command === "help" || command === "--help" || options.help === "true") {
    printHelp();
    return;
  }

  const config = loadConfig(options);
  if (command === "token") {
    await runToken(config, options);
    return;
  }

  const headers = buildHeaders(config);
  if (command === "create") {
    await runCreate(config, headers, options);
    return;
  }

  if (command === "copy") {
    await runCopy(config, headers, options);
    return;
  }

  if (command === "update") {
    await runUpdate(config, headers, options);
    return;
  }

  const getEndpoint = endpointFor(command, options);
  const url = getEndpoint((endpointPath, query) => buildUrl(config.baseUrl, endpointPath, query));
  const result = await requestJson(url, headers);

  if (command === "images") {
    const data = result.data;
    const storageValue = data?.body?.storage?.value || "";
    const pageId = data?.id || options.id;
    const images = extractStorageImages(storageValue, pageId, config.baseUrl);
    console.log(JSON.stringify({
      ok: true,
      page: {
        id: pageId,
        title: data?.title,
        space: data?.space?.key,
        version: data?.version?.number,
        updated: data?.version?.when,
        url: data?._links?.webui ? `${config.baseUrl}${data._links.webui}` : result.url,
      },
      count: images.length,
      images,
    }, null, 2));
    return;
  }

  console.log(JSON.stringify(result, null, 2));
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
