export interface EventEnvelope<TPayload> {
  id: string;
  version: 1;
  sequence: number;
  market: string;
  type: string;
  occurredAt: number;
  payload: TPayload;
  previousHash?: string;
  hash: string;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonicalize(item)]));
  }
  return typeof value === "bigint" ? value.toString() : value;
}

export function canonicalEventData<TPayload>(event: Omit<EventEnvelope<TPayload>, "hash">): string {
  return JSON.stringify(canonicalize(event));
}

export async function hashEvent<TPayload>(event: Omit<EventEnvelope<TPayload>, "hash">): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalEventData(event));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyEvent<TPayload>(event: EventEnvelope<TPayload>): Promise<boolean> {
  const { hash: _hash, ...withoutHash } = event;
  return (await hashEvent(withoutHash)) === event.hash;
}
