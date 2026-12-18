export const CREEM_PRODUCT_ID =
  process.env.CREEM_PRODUCT_ID ?? "prod_1dOsIuipXiu0FAEfXVOQuZ";

export const CREEM_FALLBACK_CHECKOUT_URL = `https://www.creem.io/payment/${CREEM_PRODUCT_ID}`;

export function getCreemConfig() {
  const apiKey = process.env.CREEM_API_KEY?.trim() ?? "";
  const baseUrl = apiKey.startsWith("creem_test_")
    ? "https://test-api.creem.io"
    : "https://api.creem.io";
  return { apiKey, baseUrl, productId: CREEM_PRODUCT_ID };
}

export function maskLicenseKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 8) return "••••" + clean.slice(-2);
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}
