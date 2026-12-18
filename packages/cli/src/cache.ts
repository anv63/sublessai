export type CacheBlockReport = {
  index: number;
  role: string;
  tokensEst: number;
  dynamicReasons: string[];
};

export type CacheLintResult = {
  totalTokensEst: number;
  cacheablePrefixBefore: number;
  cacheablePrefixAfter: number;
  estimatedInputSavingsPct: number;
  blocks: CacheBlockReport[];
  rewritten: unknown[];
};

const DYNAMIC_RULES: [string, RegExp][] = [
  ["ISO timestamp", /\b20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/],
  ["UUID / request ID", /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
  ["Unix timestamp", /\b1[7-9]\d{8}(\d{3})?\b/],
  ["Volatile time header", /\b(current time|local time|timestamp|now)\s*:/i],
];

function extractText(item: unknown): { role: string; text: string } {
  if (typeof item === "string") return { role: "block", text: item };
  if (!item || typeof item !== "object") return { role: "block", text: String(item ?? "") };
  const o = item as Record<string, unknown>;
  const role = typeof o.role === "string" ? o.role : typeof o.type === "string" ? o.type : "block";
  if (typeof o.content === "string") return { role, text: o.content };
  if (typeof o.text === "string") return { role, text: o.text };
  if (Array.isArray(o.content)) {
    const joined = o.content
      .map((c) => (typeof c === "string" ? c : c && typeof c === "object" ? String((c as { text?: unknown }).text ?? JSON.stringify(c)) : ""))
      .join("\n");
    return { role, text: joined };
  }
  return { role, text: JSON.stringify(o) };
}

export function analyzePromptCache(payload: unknown): CacheLintResult {
  const arr: unknown[] = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { messages?: unknown[] }).messages)
      ? ((payload as { messages: unknown[] }).messages)
      : [payload];

  const blocks: CacheBlockReport[] = arr.map((item, index) => {
    const { role, text } = extractText(item);
    const tokensEst = Math.max(1, Math.round(text.length / 4));
    const dynamicReasons = DYNAMIC_RULES.filter(([, re]) => re.test(text)).map(([name]) => name);
    if (role === "user" && index === arr.length - 1 && dynamicReasons.length === 0 && arr.length > 1) {
      dynamicReasons.push("live user turn");
    }
    return { index, role, tokensEst, dynamicReasons };
  });

  const totalTokensEst = blocks.reduce((s, b) => s + b.tokensEst, 0);

  let cacheablePrefixBefore = 0;
  for (const b of blocks) {
    if (b.dynamicReasons.length > 0) break;
    cacheablePrefixBefore += b.tokensEst;
  }

  const staticIdx = blocks.filter((b) => b.dynamicReasons.length === 0).map((b) => b.index);
  const dynamicIdx = blocks.filter((b) => b.dynamicReasons.length > 0).map((b) => b.index);
  const rewritten = [...staticIdx, ...dynamicIdx].map((i) => arr[i]);

  const cacheablePrefixAfter = blocks
    .filter((b) => b.dynamicReasons.length === 0)
    .reduce((s, b) => s + b.tokensEst, 0);

  const unlocked = Math.max(0, cacheablePrefixAfter - cacheablePrefixBefore);
  const estimatedInputSavingsPct =
    totalTokensEst > 0 ? Math.round((unlocked / totalTokensEst) * 85) : 0;

  return {
    totalTokensEst,
    cacheablePrefixBefore,
    cacheablePrefixAfter,
    estimatedInputSavingsPct,
    blocks,
    rewritten,
  };
}
