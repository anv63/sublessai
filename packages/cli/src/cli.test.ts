import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { decide, isFailure, signature, DEFAULT_CONFIG, type Ledger } from "./guard.js";
import { healJson } from "./heal.js";
import { predict } from "./predict.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "cli.js");

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), "sublessai-test-"));
  const env = {
    ...process.env,
    SUBLESSAI_HOME: join(root, "sublessai"),
    CLAUDE_CONFIG_DIR: join(root, "claude"),
    CODEX_HOME: join(root, "codex"),
    NO_COLOR: "1",
  };
  return { root, env };
}

function run(args: string[], env: NodeJS.ProcessEnv, input?: string) {
  return spawnSync(process.execPath, [CLI, ...args], { env, input, encoding: "utf8" });
}

const payload = (event: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    session_id: "s1",
    hook_event_name: event,
    tool_name: "Bash",
    tool_input: { command: "npm test -- auth" },
    ...extra,
  });

/* ───────── unit: fingerprint + failure detection ───────── */

test("signature is stable regardless of key order", () => {
  assert.equal(signature("Edit", { a: 1, b: { c: 2, d: 3 } }), signature("Edit", { b: { d: 3, c: 2 }, a: 1 }));
  assert.notEqual(signature("Edit", { a: 1 }), signature("Edit", { a: 2 }));
});

test("isFailure recognises Claude/Codex failure shapes", () => {
  assert.equal(isFailure({ hook_event_name: "PostToolUseFailure" }), true);
  assert.equal(isFailure({ tool_response: { exit_code: 1 } }), true);
  assert.equal(isFailure({ tool_response: { is_error: true } }), true);
  assert.equal(isFailure({ tool_response: { success: false } }), true);
  assert.equal(isFailure({ tool_response: { exit_code: 0, stdout: "ok" } }), false);
  assert.equal(isFailure({ tool_response: { filePath: "/a", success: true } }), false);
});

test("decide blocks after failLimit identical failures, not before", () => {
  const l: Ledger = { events: [] };
  const sig = "abcd1234";
  for (let i = 0; i < DEFAULT_CONFIG.failLimit - 1; i++) l.events.push({ sig, tool: "Bash", kind: "fail", ts: i });
  assert.equal(decide(l, sig, "Bash", DEFAULT_CONFIG).block, false);
  l.events.push({ sig, tool: "Bash", kind: "fail", ts: 9 });
  assert.equal(decide(l, sig, "Bash", DEFAULT_CONFIG).block, true);
  // a different call is unaffected
  assert.equal(decide(l, "ffff0000", "Bash", DEFAULT_CONFIG).block, false);
});

test("old failures fall out of the window", () => {
  const l: Ledger = { events: [] };
  for (let i = 0; i < 3; i++) l.events.push({ sig: "x", tool: "Bash", kind: "fail", ts: i });
  for (let i = 0; i < DEFAULT_CONFIG.window; i++) l.events.push({ sig: `other${i}`, tool: "Read", kind: "ok", ts: 10 + i });
  assert.equal(decide(l, "x", "Bash", DEFAULT_CONFIG).block, false);
});

test("decide blocks pure repetition without failures", () => {
  const l: Ledger = { events: [] };
  for (let i = 0; i < DEFAULT_CONFIG.repeatLimit; i++) l.events.push({ sig: "r", tool: "Read", kind: "call", ts: i });
  const d = decide(l, "r", "Read", DEFAULT_CONFIG);
  assert.equal(d.block, true);
});

/* ───────── e2e: simulated Claude Code hook session ───────── */

test("e2e: guard trips on the 4th identical failing Bash call with exit 2", () => {
  const { env } = sandbox();
  for (let i = 1; i <= 3; i++) {
    const pre = run(["guard", "pre", "--client", "claude"], env, payload("PreToolUse"));
    assert.equal(pre.status, 0, `attempt ${i} should pass`);
    const post = run(["guard", "fail", "--client", "claude"], env, payload("PostToolUseFailure", { error: "1 failing" }));
    assert.equal(post.status, 0);
  }
  const blocked = run(["guard", "pre", "--client", "claude"], env, payload("PreToolUse"));
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /Circuit breaker tripped/);

  // a different command is still allowed
  const other = run(["guard", "pre", "--client", "claude"], env, payload("PreToolUse", { tool_input: { command: "cat src/auth/token.ts" } }));
  assert.equal(other.status, 0);

  // block was logged
  const log = readFileSync(join(env.SUBLESSAI_HOME!, "events.jsonl"), "utf8");
  assert.match(log, /"type":"block"/);
});

test("e2e: sessions are isolated", () => {
  const { env } = sandbox();
  for (let i = 0; i < 3; i++) run(["guard", "fail", "--client", "claude"], env, payload("PostToolUseFailure"));
  const otherSession = run(["guard", "pre", "--client", "claude"], env, payload("PreToolUse", { session_id: "s2" }));
  assert.equal(otherSession.status, 0);
});

test("e2e: guard fails open on garbage input and respects SUBLESSAI_DISABLE", () => {
  const { env } = sandbox();
  assert.equal(run(["guard", "pre"], env, "not json").status, 0);
  for (let i = 0; i < 3; i++) run(["guard", "fail"], env, payload("PostToolUseFailure"));
  assert.equal(run(["guard", "pre"], { ...env, SUBLESSAI_DISABLE: "1" }, payload("PreToolUse")).status, 0);
});

/* ───────── e2e: real Codex payload shape (plain-text tool_response, no exit code) ───────── */

const codex = (event: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    session_id: "01a2850e-7bc0-7711-b1bd-e13c62a06777",
    turn_id: "t1",
    hook_event_name: event,
    model: "gpt-6-astra",
    tool_name: "Bash",
    tool_use_id: "call_x",
    tool_input: { command: "ls /this-folder-does-not-exist" },
    ...extra,
  });

test("e2e: Codex plain-text failures trip the breaker on the 4th attempt", () => {
  const { env } = sandbox();
  for (let i = 1; i <= 3; i++) {
    assert.equal(run(["guard", "pre", "--client", "codex"], env, codex("PreToolUse")).status, 0, `attempt ${i}`);
    run(["guard", "post", "--client", "codex"], env, codex("PostToolUse", { tool_response: "bwrap: loopback: Failed RTM_NEWADDR: Operation not permitted" }));
  }
  const r = run(["guard", "pre", "--client", "codex"], env, codex("PreToolUse"));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /already failed 3/);
});

test("e2e: same call with identical (non-error) output 4× is blocked", () => {
  const { env } = sandbox();
  const ok = codex("PostToolUse", { tool_input: { command: "git status" }, tool_response: "On branch main\nnothing to commit" });
  const pre = codex("PreToolUse", { tool_input: { command: "git status" } });
  for (let i = 0; i < 4; i++) {
    assert.equal(run(["guard", "pre", "--client", "codex"], env, pre).status, 0);
    run(["guard", "post", "--client", "codex"], env, ok);
  }
  const r = run(["guard", "pre", "--client", "codex"], env, pre);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /identical result 4/);
});

test("isFailure: Codex text outputs", () => {
  assert.equal(isFailure({ tool_response: "ls: cannot access '/x': No such file or directory" }), true);
  assert.equal(isFailure({ tool_response: "Exit code: 1\nWall time: 0.1s" }), true);
  assert.equal(isFailure({ tool_response: "  3 failing\n" }), true);
  assert.equal(isFailure({ tool_response: "Exit code: 0\nhello" }), false);
  assert.equal(isFailure({ tool_response: "src/index.ts\nsrc/app.ts" }), false);
  assert.equal(isFailure({ tool_response: { exit_code: 0, stderr: "warning: Permission denied (ignored)" } }), false, "structured exit 0 wins");
});

/* ───────── e2e: init / remove ───────── */

test("e2e: init --claude merges hooks without clobbering existing settings; remove restores", () => {
  const { env } = sandbox();
  const settings = join(env.CLAUDE_CONFIG_DIR!, "settings.json");
  mkdirSync(env.CLAUDE_CONFIG_DIR!, { recursive: true });
  const original = {
    model: "sonnet",
    hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "~/my-own-hook.sh" }] }] },
  };
  writeFileSync(settings, JSON.stringify(original, null, 2));

  const r = run(["init", "--claude"], env);
  assert.equal(r.status, 0, r.stderr);
  const after = JSON.parse(readFileSync(settings, "utf8"));
  assert.equal(after.model, "sonnet");
  assert.equal(after.hooks.PreToolUse.length, 2, "user hook kept + ours added");
  assert.ok(after.hooks.PreToolUse[0].hooks[0].command.includes("my-own-hook"));
  assert.ok(after.hooks.PreToolUse[1].hooks[0].command.includes("guard pre --client claude"));
  assert.ok(after.hooks.PostToolUse && after.hooks.PostToolUseFailure);
  assert.ok(existsSync(`${settings}.sublessai.bak`));
  assert.ok(existsSync(join(env.SUBLESSAI_HOME!, "bin", "cli.js")), "runtime copied");

  // idempotent
  run(["init", "--claude"], env);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks.PreToolUse.length, 2);

  // the installed hook command actually runs
  const cmd: string = after.hooks.PreToolUse[1].hooks[0].command;
  const sh = spawnSync(cmd, { shell: true, env, input: payload("PreToolUse"), encoding: "utf8" });
  assert.equal(sh.status, 0, sh.stderr);

  const rm = run(["remove", "--claude"], env);
  assert.equal(rm.status, 0);
  assert.deepEqual(JSON.parse(readFileSync(settings, "utf8")), original);
});

test("e2e: init --codex writes ~/.codex/hooks.json", () => {
  const { env } = sandbox();
  const r = run(["init", "--codex"], env);
  assert.equal(r.status, 0, r.stderr);
  const hooks = JSON.parse(readFileSync(join(env.CODEX_HOME!, "hooks.json"), "utf8"));
  assert.ok(hooks.hooks.PreToolUse[0].hooks[0].command.includes("guard pre --client codex"));
  assert.match(r.stdout, /\/hooks/);
});

test("e2e: init refuses to touch invalid JSON", () => {
  const { env } = sandbox();
  mkdirSync(env.CLAUDE_CONFIG_DIR!, { recursive: true });
  const p = join(env.CLAUDE_CONFIG_DIR!, "settings.json");
  writeFileSync(p, "{ broken");
  const r = run(["init", "--claude"], env);
  assert.equal(r.status, 1);
  assert.equal(readFileSync(p, "utf8"), "{ broken");
});

/* ───────── heal + predict ───────── */

test("heal repairs typical LLM JSON faults", () => {
  const r = healJson("Sure! ```json\n{ status: 'ok', items: [1, 2, 3,], done: True,\n```");
  assert.equal(r.ok, true);
  assert.deepEqual(JSON.parse(r.output), { status: "ok", items: [1, 2, 3], done: true });
});

test("heal closes truncated output", () => {
  const r = healJson('{"a": [{"b": 1}, {"b": 2');
  assert.equal(r.ok, true);
  assert.deepEqual(JSON.parse(r.output), { a: [{ b: 1 }, { b: 2 }] });
});

test("e2e: heal via stdin", () => {
  const { env } = sandbox();
  const r = run(["heal"], env, "{a: 1,}");
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), { a: 1 });
});

test("predict picks a model the user owns", () => {
  const r = predict({ text: "fix the failing auth test", preset: null, scope: "small", assets: new Set(["chatgptPlus"]) });
  assert.equal(r.model.vendor, "openai");
  assert.ok(r.window && r.window.low < r.window.high);
});

test("e2e: predict CLI", () => {
  const { env } = sandbox();
  const r = run(["predict", "refactor auth module across services", "--scope", "large", "--plans", "claude-pro"], env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /#1 model/);
  assert.match(r.stdout, /Claude/);
});

/* ───────── Lifetime Pro: activation, semantic loop guard, ledger, cache ───────── */

test("e2e: Pro license activation unlocks semantic loop guard, ledger, and cache --rewrite", async () => {
  const { createServer } = await import("node:http");
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);

  const srv = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json", Connection: "close" });
    if (req.url === "/api/activate") {
      res.end(
        JSON.stringify({
          ok: true,
          tier: "pro",
          keyMask: "SBL1••••9999",
          instanceId: "ins_test_1",
          instanceName: "test-box",
          activations: 1,
          activationLimit: 3,
          activatedAt: "2026-12-18T00:00:00Z",
        }),
      );
      return;
    }
    res.end(JSON.stringify({ ok: true }));
  });
  await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", () => resolve()));
  const port = (srv.address() as { port: number }).port;

  try {
    const { env: baseEnv } = sandbox();
    const env = { ...baseEnv, SUBLESSAI_LICENSE_URL: `http://127.0.0.1:${port}` };

    // Before activation, ledger requires Pro
    assert.equal(run(["ledger"], env).status, 1);

    // Activate Pro (async so in-process mock server can respond)
    const act = await execFileAsync(process.execPath, [CLI, "activate", "SBL1-TEST-KEY-9999", "--name", "test-box"], { env });
    assert.match(act.stdout, /Lifetime Pro activated/);

    // Semantic loop guard: 4 varied failing edits on the exact same file trip on the 5th attempt
    for (let i = 1; i <= 4; i++) {
      const editPayload = (ev: string) =>
        JSON.stringify({
          session_id: "sem1",
          hook_event_name: ev,
          tool_name: "Edit",
          tool_input: { file_path: "src/auth.ts", old_string: `v${i}`, new_string: `v${i + 1}` },
          error: ev === "PostToolUseFailure" ? "Typecheck failed" : undefined,
        });
      assert.equal(run(["guard", "pre", "--client", "claude"], env, editPayload("PreToolUse")).status, 0);
      assert.equal(run(["guard", "fail", "--client", "claude"], env, editPayload("PostToolUseFailure")).status, 0);
    }
    const fifth = run(
      ["guard", "pre", "--client", "claude"],
      env,
      JSON.stringify({
        session_id: "sem1",
        hook_event_name: "PreToolUse",
        tool_name: "Edit",
        tool_input: { file_path: "src/auth.ts", old_string: "v99", new_string: "v100" },
      }),
    );
    assert.equal(fifth.status, 2);
    assert.match(fifth.stderr, /Semantic loop breaker tripped/);

    // Ledger now succeeds and reports recorded Claude calls
    const led = run(["ledger"], env);
    assert.equal(led.status, 0, led.stderr);
    assert.match(led.stdout, /Claude Pro/);

    // Cache --rewrite moves static block ahead of dynamic timestamp block
    const msgs = JSON.stringify({
      messages: [
        { role: "system", content: "Current time: 2026-12-18T00:00:00Z" },
        { role: "system", content: "You are a strict TypeScript refactoring engine. ".repeat(40) },
      ],
    });
    const rew = run(["cache", "--rewrite"], env, msgs);
    assert.equal(rew.status, 0, rew.stderr);
    const parsed = JSON.parse(rew.stdout) as { messages: Array<{ content: string }> };
    assert.match(parsed.messages[0].content, /strict TypeScript/);
    assert.match(parsed.messages[1].content, /Current time:/);

    // Deactivate frees slot
    await execFileAsync(process.execPath, [CLI, "deactivate"], { env });
    assert.equal(run(["ledger"], env).status, 1);
  } finally {
    srv.closeAllConnections();
    srv.close();
  }
});
