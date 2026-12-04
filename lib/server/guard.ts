import "server-only";
import { NextResponse } from "next/server";

// Simple in-memory rate limit per IP (per server instance). Protects the AI key in a demo.
const hits = new Map<string, number[]>();

export function rateLimited(req: Request, bucket: string, max: number, windowMs = 60_000): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

export const reply = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const oops = (message: string, status: number, code: string) => NextResponse.json({ error: message, code }, { status });
