/** Tiny, dependency-free JSON repair used by the on-page demo.
 *  Mirrors what the CLI's self-healer does on common LLM output faults. */
export type HealResult = { ok: boolean; output: string; repairs: string[]; ms: number };

export function healJson(src: string): HealResult {
  const t0 = performance.now();
  const repairs = new Set<string>();
  let s = src.trim();

  // strip markdown fences
  if (s.includes("```")) {
    s = s.replace(/```[a-zA-Z]*/g, "").trim();
    repairs.add("stripped markdown fence");
  }
  // leading prose before first brace
  const first = s.search(/[{[]/);
  if (first > 0) {
    s = s.slice(first);
    repairs.add("removed leading prose");
  }

  // tokenise-ish pass: convert single-quoted strings, track structure
  let out = "";
  const stack: string[] = [];
  let inStr = false;
  let quote = '"';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === "\\") {
        out += c + (s[i + 1] ?? "");
        i++;
        continue;
      }
      if (c === quote) {
        inStr = false;
        out += '"';
        continue;
      }
      if (c === '"' && quote === "'") {
        out += '\\"';
        continue;
      }
      if (c === "\n") {
        out += "\\n";
        repairs.add("escaped raw newline");
        continue;
      }
      out += c;
      continue;
    }
    if (c === '"' || c === "'") {
      if (c === "'") repairs.add("single → double quotes");
      inStr = true;
      quote = c;
      out += '"';
      continue;
    }
    if (c === "{" || c === "[") stack.push(c === "{" ? "}" : "]");
    if (c === "}" || c === "]") stack.pop();
    out += c;
  }
  if (inStr) {
    out += '"';
    repairs.add("closed unterminated string");
  }

  // unquoted keys
  const keyed = out.replace(/([{,]\s*)([A-Za-z_$][\w$-]*)(\s*:)/g, (_, a, k, b) => {
    repairs.add("quoted bare keys");
    return `${a}"${k}"${b}`;
  });
  out = keyed;

  // python / js literals
  out = out.replace(/:\s*(True|False|None|undefined)\b/g, (_, v) => {
    repairs.add("normalised literals");
    return ": " + (v === "True" ? "true" : v === "False" ? "false" : "null");
  });

  // trailing commas (before close or EOF)
  const noTrail = out.replace(/,(\s*[}\]])/g, "$1").replace(/,\s*$/, "");
  if (noTrail !== out) repairs.add("removed trailing commas");
  out = noTrail;

  // close truncated structures
  if (stack.length) {
    out = out.replace(/[,:\s]+$/, "") + stack.reverse().join("");
    repairs.add(`closed ${stack.length} truncated bracket${stack.length > 1 ? "s" : ""}`);
  }

  try {
    const parsed = JSON.parse(out);
    return { ok: true, output: JSON.stringify(parsed, null, 2), repairs: [...repairs], ms: performance.now() - t0 };
  } catch {
    return { ok: false, output: out, repairs: [...repairs], ms: performance.now() - t0 };
  }
}
