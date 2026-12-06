import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const FIX =
  "A property map on a MATCH after UNWIND is a containment scan: Postgres nested-loops every vertex. Match the node bare and compare with WHERE equality, as in `MATCH (c) WHERE c.jobId = $jobId AND c.id = row.id`.";

/** A per-row MATCH carries a property map. A map before UNWIND is one lookup and is left alone. */
export function perRowPropertyMap(query: string): boolean {
  const unwind = query.search(/\bUNWIND\b/);
  if (unwind < 0) return false;
  return /MATCH\s*\([^)]*\{/.test(query.slice(unwind));
}

function templateSegments(source: string): { text: string; line: number }[] {
  const segments: { text: string; line: number }[] = [];
  const lineAt = (index: number) => source.slice(0, index).split("\n").length;
  let i = 0;
  while (i < source.length) {
    const start = source.indexOf("`", i);
    if (start < 0) break;
    let j = start + 1;
    let content = "";
    let contentStart = j;
    while (j < source.length) {
      const ch = source[j];
      if (ch === "\\") {
        content += source.slice(j, j + 2);
        j += 2;
        continue;
      }
      if (ch === "$" && source[j + 1] === "{") {
        segments.push({ text: content, line: lineAt(contentStart) });
        content = "";
        j = skipBraces(source, j + 1);
        contentStart = j;
        continue;
      }
      if (ch === "`") {
        segments.push({ text: content, line: lineAt(contentStart) });
        j += 1;
        break;
      }
      content += ch;
      j += 1;
    }
    i = j;
  }
  return segments;
}

function skipBraces(source: string, open: number): number {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return source.length;
}

function findings(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".ts")) continue;
    const source = readFileSync(join(dir, name), "utf8");
    for (const segment of templateSegments(source)) {
      if (perRowPropertyMap(segment.text)) out.push(`${name}:${segment.line}`);
    }
  }
  return out;
}

const src = fileURLToPath(new URL("../src/", import.meta.url));

test("the queries 4e28f7d rewrote are still rejected", () => {
  const bad = [
    "MATCH (d:Document {jobId: $jobId}) UNWIND $roots AS r MATCH (c {jobId: $jobId, id: r}) CREATE (c)-[:IN]->(d)",
    "UNWIND $edges AS e MATCH (c {jobId: $jobId, id: e.child}), (p {jobId: $jobId, id: e.parent}) CREATE (c)-[:IN]->(p)",
    "UNWIND $rows AS r MATCH (e {jobId: $jobId, id: r.elementId}) CREATE (n)-[:FROM]->(e)",
  ];
  for (const query of bad) expect(perRowPropertyMap(query), query).toBe(true);
});

test("a WHERE equality after UNWIND, and a property map with no UNWIND, are allowed", () => {
  const ok = [
    "MATCH (d:Document {jobId: $jobId}) UNWIND $roots AS r MATCH (c) WHERE c.jobId = $jobId AND c.id = r CREATE (c)-[:IN]->(d)",
    "UNWIND $edges AS e MATCH (c), (p) WHERE c.jobId = $jobId AND c.id = e.child AND p.jobId = $jobId AND p.id = e.parent CREATE (c)-[:IN]->(p)",
    "UNWIND $rows AS row CREATE (n:Section) SET n = row",
    "MATCH (n {jobId: $jobId}) DETACH DELETE n",
    "UNWIND $rows AS row MATCH (a), (b) WHERE a.runId = $runId AND a.id = row.fromId CREATE (a)-[:RELATES_TO {position: row.position}]->(b)",
  ];
  for (const query of ok) expect(perRowPropertyMap(query), query).toBe(false);
});

test("no graph query matches a per-row node with a property map", () => {
  expect(findings(src), FIX).toEqual([]);
});
