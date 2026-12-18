import { NextResponse } from "next/server";
import { getCreemConfig, maskLicenseKey } from "@/lib/creem";

type CreemLicenseShape = {
  id?: string;
  status?: string;
  key?: string;
  activation?: number;
  activated?: number;
  activation_limit?: number;
  expires_at?: string | null;
  product_id?: string;
  instance?: {
    id?: string;
    name?: string;
    status?: string;
    created_at?: string;
  };
  license?: CreemLicenseShape;
  message?: string | string[];
  error?: string;
};

export async function POST(request: Request) {
  const { apiKey, baseUrl, productId } = getCreemConfig();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "License server is not configured yet (missing CREEM_API_KEY)." },
      { status: 503 },
    );
  }

  let body: { key?: unknown; instance_name?: unknown };
  try {
    body = (await request.json()) as { key?: unknown; instance_name?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const key = typeof body.key === "string" ? body.key.trim() : "";
  const instanceName =
    typeof body.instance_name === "string" && body.instance_name.trim()
      ? body.instance_name.trim().slice(0, 120)
      : "sublessai-cli";

  if (key.length < 6 || key.length > 160) {
    return NextResponse.json(
      { ok: false, error: "Please provide a valid SublessAI Pro license key." },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch(`${baseUrl}/v1/licenses/activate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        key,
        instance_name: instanceName,
      }),
      cache: "no-store",
    });

    const raw = (await upstream.json().catch(() => ({}))) as CreemLicenseShape;
    const lic = raw.license ?? raw;

    if (!upstream.ok) {
      const msg = Array.isArray(raw.message)
        ? raw.message.join("; ")
        : raw.message || raw.error || `Activation rejected (HTTP ${upstream.status}).`;
      return NextResponse.json({ ok: false, error: msg }, { status: upstream.status });
    }

    if (lic.product_id && lic.product_id !== productId) {
      return NextResponse.json(
        { ok: false, error: "This license key does not belong to SublessAI Lifetime Pro." },
        { status: 403 },
      );
    }

    if (lic.status && lic.status !== "active") {
      return NextResponse.json(
        { ok: false, error: `License status is "${lic.status}" (expected "active").` },
        { status: 403 },
      );
    }

    return NextResponse.json({
      ok: true,
      tier: "pro",
      product: "SublessAI Lifetime Pro",
      keyMask: maskLicenseKey(key),
      instanceId: lic.instance?.id ?? "active",
      instanceName: lic.instance?.name ?? instanceName,
      activations: lic.activation ?? lic.activated ?? 1,
      activationLimit: lic.activation_limit ?? 3,
      expiresAt: lic.expires_at ?? null,
      activatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not reach upstream license verification service." },
      { status: 502 },
    );
  }
}
