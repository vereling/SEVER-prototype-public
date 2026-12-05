import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const KINDS = new Set(["zeta", "epsilon", "delta", "gamma", "beta", "alpha"]);

function fileFor(kind) {
  return `src/game/lookbook/${kind}.json`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function kindFromUrl(url) {
  try {
    const q = new URL(url ?? "", "http://local").searchParams.get("kind");
    return KINDS.has(q) ? q : "beta";
  } catch {
    return "beta";
  }
}

/** Dev-only GET/POST so the garage can write the lookbook into the repo. */
export function lookbookPlugin() {
  return {
    name: "sever-lookbook",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url ?? "";
        const pathOnly = raw.split("?", 1)[0];
        if (pathOnly !== "/__lookbook") {
          next();
          return;
        }
        res.setHeader("Content-Type", "application/json");
        const method = (req.method ?? "GET").toUpperCase();
        if (method === "GET") {
          const kind = kindFromUrl(raw);
          const file = join(server.config.root, fileFor(kind));
          try {
            res.end(readFileSync(file, "utf8"));
          } catch {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: "none" }));
          }
          return;
        }
        if (method === "POST") {
          try {
            const parsed = JSON.parse(await readBody(req));
            const kind = KINDS.has(parsed?.kind) ? parsed.kind : null;
            if (
              (parsed?.version !== 1 && parsed?.version !== 2) ||
              !kind ||
              !parsed.parts ||
              !parsed.hold
            ) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "bad" }));
              return;
            }
            const file = join(server.config.root, fileFor(kind));
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, `${JSON.stringify(parsed, null, 2)}\n`);
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "bad" }));
          }
          return;
        }
        res.statusCode = 405;
        res.end(JSON.stringify({ error: "method" }));
      });
    },
  };
}
