import { NextRequest, NextResponse } from "next/server";

export function parseIntSafe(v: string): number | null {
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
}

/**
 * Request body'yi güvenli şekilde parse eder.
 * Malformed JSON gelirse hata yerine null döner.
 */
export async function safeJson<T = Record<string, unknown>>(req: NextRequest): Promise<T | null> {
  try {
    return await req.json() as T;
  } catch {
    return null;
  }
}

/**
 * safeJson wrapper — parse başarısızsa otomatik 400 response döner.
 */
export async function parseBody<T = Record<string, unknown>>(
  req: NextRequest,
): Promise<{ data: T; error?: never } | { data?: never; error: NextResponse }> {
  const data = await safeJson<T>(req);
  if (data === null) {
    return { error: NextResponse.json({ hata: "Geçersiz JSON" }, { status: 400 }) };
  }
  return { data };
}
