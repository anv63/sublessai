import { NextResponse } from "next/server";
import { getCreemConfig } from "@/lib/creem";

export async function POST(request: Request) {
  const { apiKey, baseUrl } = getCreemConfig();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "License server is not configured yet." },
      { status: 503 },
    );
  }

  let body: { key?: unknown; instance_id?: unknown };
  try {
    body = (await request.json()) as { key?: unknown; instance_id?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const key = typeof body.key === "string" ? body.key.trim() : "";
  const instanceId = typeof body.instance_id === "string" ? body.instance_id.trim() : "";

  if (!key || !instanceId) {
    return NextResponse.json(
      { ok: false, error: "Both key and instance_id are required to free an activation slot." },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(`${baseUrl}/v1/licenses/deactivate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        key,
        instance_id: instanceId,
      }),
      cache: "no-store",
    });

    if (!upstream.ok) {
      const raw = (await upstream.json().catch(() => ({}))) as {
        message?: string | string[];
        error?: string;
      };
      const msg = Array.isArray(raw.message)
        ? raw.message.join("; ")
        : raw.message || raw.error || `Deactivation failed (HTTP ${upstream.status}).`;
      return NextResponse.json({ ok: false, error: msg }, { status: upstream.status });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach upstream license service." },
      { status: 502 },
    );
  }
}
