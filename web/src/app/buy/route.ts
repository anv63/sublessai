import { NextResponse } from "next/server";
import { CREEM_FALLBACK_CHECKOUT_URL, getCreemConfig } from "@/lib/creem";

export async function GET(request: Request) {
  const { apiKey, baseUrl, productId } = getCreemConfig();
  const origin = new URL(request.url).origin;
  const successUrl = origin.includes("localhost")
    ? `${origin}/thanks`
    : "https://sublessai.tech/thanks";

  if (!apiKey) {
    return NextResponse.redirect(CREEM_FALLBACK_CHECKOUT_URL, 303);
  }

  try {
    const res = await fetch(`${baseUrl}/v1/checkouts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        product_id: productId,
        success_url: successUrl,
      }),
      cache: "no-store",
    });

    if (res.ok) {
      const data = (await res.json()) as { checkout_url?: string };
      if (data.checkout_url) {
        return NextResponse.redirect(data.checkout_url, 303);
      }
    }
  } catch {
    // Fall back to the direct hosted Creem checkout URL below
  }

  return NextResponse.redirect(CREEM_FALLBACK_CHECKOUT_URL, 303);
}
