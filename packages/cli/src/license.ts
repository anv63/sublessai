import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { hostname, platform } from "node:os";
import { paths } from "./paths.js";

export type StoredLicense = {
  tier: "pro";
  key: string;
  keyMask: string;
  instanceId: string;
  instanceName: string;
  activations: number;
  activationLimit: number;
  activatedAt: string;
};

const DEFAULT_SERVER = () => process.env.SUBLESSAI_LICENSE_URL ?? "https://sublessai.tech";

export function readLicense(): StoredLicense | null {
  try {
    const raw = JSON.parse(readFileSync(paths.license(), "utf8")) as StoredLicense;
    if (raw && raw.tier === "pro" && typeof raw.key === "string" && raw.key.length >= 6) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function isPro(): boolean {
  return readLicense() !== null;
}

export async function activateLicense(key: string, instanceLabel?: string): Promise<StoredLicense> {
  const cleanKey = key.trim();
  if (cleanKey.length < 6) {
    throw new Error("License key looks too short.");
  }
  const instanceName = instanceLabel?.trim() || `${hostname()} (${platform()})`;
  const res = await fetch(`${DEFAULT_SERVER()}/api/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: cleanKey, instance_name: instanceName }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    keyMask?: string;
    instanceId?: string;
    instanceName?: string;
    activations?: number;
    activationLimit?: number;
    activatedAt?: string;
  };

  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Activation failed (HTTP ${res.status}).`);
  }

  const stored: StoredLicense = {
    tier: "pro",
    key: cleanKey,
    keyMask: data.keyMask ?? `${cleanKey.slice(0, 4)}••••${cleanKey.slice(-4)}`,
    instanceId: data.instanceId ?? "active",
    instanceName: data.instanceName ?? instanceName,
    activations: data.activations ?? 1,
    activationLimit: data.activationLimit ?? 3,
    activatedAt: data.activatedAt ?? new Date().toISOString(),
  };

  mkdirSync(paths.home(), { recursive: true });
  writeFileSync(paths.license(), JSON.stringify(stored, null, 2) + "\n", { mode: 0o600 });
  try {
    chmodSync(paths.license(), 0o600);
  } catch {
    // ignore on platforms without POSIX chmod
  }
  return stored;
}

export async function deactivateLicense(): Promise<{ removed: boolean; remoteFreed: boolean }> {
  const lic = readLicense();
  if (!lic) return { removed: false, remoteFreed: false };

  let remoteFreed = false;
  try {
    const res = await fetch(`${DEFAULT_SERVER()}/api/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: lic.key, instance_id: lic.instanceId }),
    });
    remoteFreed = res.ok;
  } catch {
    remoteFreed = false;
  }

  if (existsSync(paths.license())) {
    unlinkSync(paths.license());
  }
  return { removed: true, remoteFreed };
}
