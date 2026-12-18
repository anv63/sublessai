import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { request as httpsRequest } from "node:https";
import { recordUsage } from "./ledger.js";
import { healJson } from "./heal.js";

const UPSTREAMS: Record<string, { host: string; client: string }> = {
  "/anthropic": { host: "api.anthropic.com", client: "anthropic" },
  "/openai": { host: "api.openai.com", client: "openai" },
};

export function startLocalProxy(port = 7337, opts: { healJsonResponses?: boolean } = {}) {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? "/";
    if (url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, service: "sublessai-local-proxy" }));
      return;
    }

    const prefix = Object.keys(UPSTREAMS).find((p) => url === p || url.startsWith(p + "/"));
    if (!prefix) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "Route through /anthropic/... or /openai/v1/...",
        }),
      );
      return;
    }

    const target = UPSTREAMS[prefix];
    const upstreamPath = url.slice(prefix.length) || "/";
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const reqBody = Buffer.concat(chunks);
      const headers: Record<string, string | string[]> = {};
      for (const [k, v] of Object.entries(req.headers)) {
        if (!v) continue;
        const low = k.toLowerCase();
        if (low === "host" || low === "content-length" || low === "connection") continue;
        headers[k] = v;
      }
      headers["host"] = target.host;
      headers["content-length"] = String(reqBody.length);
      headers["accept-encoding"] = "identity";

      const wantHeal = opts.healJsonResponses || req.headers["x-sublessai-heal"] === "1";

      const up = httpsRequest(
        {
          hostname: target.host,
          port: 443,
          path: upstreamPath,
          method: req.method,
          headers,
        },
        (upRes) => {
          const contentType = String(upRes.headers["content-type"] ?? "");
          const isSse = contentType.includes("text/event-stream");

          if (isSse) {
            res.writeHead(upRes.statusCode ?? 200, upRes.headers);
            let outBytes = 0;
            upRes.on("data", (c: Buffer) => {
              outBytes += c.length;
              res.write(c);
            });
            upRes.on("end", () => {
              res.end();
              recordUsage({
                ts: Date.now(),
                client: target.client,
                session: "proxy",
                tool: upstreamPath,
                inTok: Math.round(reqBody.length / 4),
                outTok: Math.round(outBytes / 4),
              });
            });
            return;
          }

          const resChunks: Buffer[] = [];
          upRes.on("data", (c: Buffer) => resChunks.push(c));
          upRes.on("end", () => {
            let buf = Buffer.concat(resChunks);
            let inTok = Math.round(reqBody.length / 4);
            let outTok = Math.round(buf.length / 4);

            try {
              const parsed = JSON.parse(buf.toString("utf8")) as Record<string, unknown>;
              const usage = parsed.usage as Record<string, number> | undefined;
              if (usage) {
                inTok = usage.input_tokens ?? usage.prompt_tokens ?? inTok;
                outTok = usage.output_tokens ?? usage.completion_tokens ?? outTok;
              }
              if (wantHeal) {
                const choices = parsed.choices as Array<{ message?: { content?: string } }> | undefined;
                if (Array.isArray(choices) && typeof choices[0]?.message?.content === "string") {
                  const healed = healJson(choices[0].message.content);
                  if (healed.ok) {
                    choices[0].message.content = healed.output;
                    buf = Buffer.from(JSON.stringify(parsed));
                  }
                }
              }
            } catch {
              // pass raw body untouched
            }

            recordUsage({
              ts: Date.now(),
              client: target.client,
              session: "proxy",
              tool: upstreamPath,
              inTok,
              outTok,
            });

            const outHeaders = { ...upRes.headers, "content-length": String(buf.length) };
            res.writeHead(upRes.statusCode ?? 200, outHeaders);
            res.end(buf);
          });
        },
      );

      up.on("error", (err) => {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      });

      if (reqBody.length) up.write(reqBody);
      up.end();
    });
  });

  server.listen(port, "127.0.0.1");
  return server;
}
