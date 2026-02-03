#!/usr/bin/env node
/**
 * Update CHANGELOG.md from Conventional Commits.
 * Usage: node update-changelog.mjs [--dry-run] [--version 1.0.0] [--since ref] [--repo path] [--changelog path]
 */

import { execSync } from "child_process";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

const TYPE_TO_SECTION = {
  feat: "Added",
  fix: "Fixed",
  docs: "Changed",
  style: "Changed",
  refactor: "Changed",
  perf: "Changed",
  test: "Changed",
  chore: "Changed",
  ci: "Changed",
  build: "Changed",
};

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    dryRun: false,
    version: "Unreleased",
    since: null,
    repo: process.cwd(),
    changelog: "CHANGELOG.md",
  };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dry-run") opts.dryRun = true;
    else if (args[i] === "--version" && args[i + 1]) opts.version = args[++i];
    else if (args[i] === "--since" && args[i + 1]) opts.since = args[++i];
    else if (args[i] === "--repo" && args[i + 1]) opts.repo = args[++i];
    else if (args[i] === "--changelog" && args[i + 1]) opts.changelog = args[++i];
  }
  return opts;
}

function getSinceRef(repoPath) {
  try {
    const out = execSync("git describe --tags --abbrev=0 2>/dev/null || true", {
      cwd: repoPath,
      encoding: "utf8",
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function getCommits(repoPath, sinceRef) {
  const range = sinceRef ? `${sinceRef}..HEAD` : "HEAD";
  const format = "%H%x00%s%x00%b%x00";
  let out;
  try {
    out = execSync(`git log ${range} --pretty=format:${format} --no-merges`, {
      cwd: repoPath,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (e) {
    if (e.status === 128) return [];
    throw e;
  }
  const commits = [];
  const blocks = out.split("\0\0");
  for (const block of blocks) {
    const parts = block.split("\0");
    if (parts.length < 2) continue;
    const [hash, subject, body = ""] = parts;
    const shortHash = hash ? hash.slice(0, 7) : "";
    commits.push({ hash: shortHash, subject: subject.trim(), body: body.trim() });
  }
  return commits;
}

function parseConventional(subject) {
  const match = subject.match(/^(\w+)(\([^)]*\))?(!)?:\s*(.+)$/);
  if (!match) return { type: "other", scope: null, breaking: false, description: subject };
  const [, type, scope, breaking, description] = match;
  return {
    type: type.toLowerCase(),
    scope: scope ? scope.slice(1, -1) : null,
    breaking: !!breaking,
    description: description.trim(),
  };
}

function groupBySection(commits) {
  const sections = {
    Added: [],
    Fixed: [],
    Changed: [],
    Other: [],
    Breaking: [],
  };
  const oneLine = (s) => String(s).trim().replace(/\s+/g, " ");
  for (const c of commits) {
    const parsed = parseConventional(c.subject);
    const desc = oneLine(parsed.description);
    const line = parsed.scope ? `- ${parsed.type}(${parsed.scope}): ${desc}` : `- ${parsed.type}: ${desc}`;
    const withHash = c.hash ? `${line} (${c.hash})` : line;

    if (parsed.breaking || (c.body && /BREAKING CHANGE:/i.test(c.body))) {
      sections.Breaking.push(withHash);
      continue;
    }
    const section = TYPE_TO_SECTION[parsed.type] || "Other";
    if (!sections[section]) sections[section] = [];
    sections[section].push(withHash);
  }
  return sections;
}

function formatSectionBlock(version, sections) {
  const date = version === "Unreleased" ? new Date().toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const title = version === "Unreleased" ? `## [Unreleased] - ${date}` : `## [${version}] - ${date}`;
  const lines = [title, ""];
  const order = ["Breaking", "Added", "Changed", "Fixed", "Other"];
  for (const name of order) {
    const entries = sections[name];
    if (!entries || entries.length === 0) continue;
    lines.push(`### ${name}`);
    lines.push("");
    for (const e of entries) lines.push(e);
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

function readExistingChangelog(changelogPath) {
  if (!existsSync(changelogPath)) return "";
  return readFileSync(changelogPath, "utf8");
}

function mergeOrPrepend(existing, newBlock) {
  const unreleasedMatch = existing.match(/^##\s*\[Unreleased\][\s\S]*?(?=\n##\s*\[|\n##\s*\[Unreleased\]|$)/m);
  if (unreleasedMatch) {
    const before = existing.slice(0, unreleasedMatch.index);
    const after = existing.slice(unreleasedMatch.index + unreleasedMatch[0].length);
    return before + newBlock + "\n\n" + after.trimStart();
  }
  const firstVersion = existing.match(/^##\s*\[[\d.]+\]/m);
  if (firstVersion) {
    const idx = firstVersion.index;
    return existing.slice(0, idx) + newBlock + "\n\n" + existing.slice(idx);
  }
  return newBlock + "\n\n" + existing.trim();
}

function main() {
  const opts = parseArgs();
  const changelogPath = join(opts.repo, opts.changelog);

  const sinceRef = opts.since ?? getSinceRef(opts.repo);
  const commits = getCommits(opts.repo, sinceRef);

  if (commits.length === 0) {
    console.error("No commits found for range:", opts.since ? `${opts.since}..HEAD` : "HEAD");
    process.exit(0);
  }

  const sections = groupBySection(commits);
  const newBlock = formatSectionBlock(opts.version, sections);

  if (opts.dryRun) {
    console.log(newBlock);
    process.exit(0);
  }

  const existing = readExistingChangelog(changelogPath);
  const content = existing ? mergeOrPrepend(existing, newBlock) : newBlock + "\n";
  writeFileSync(changelogPath, content, "utf8");
  console.log("Updated", changelogPath);
}

main();
