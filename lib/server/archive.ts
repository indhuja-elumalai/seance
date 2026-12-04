import "server-only";

const UA = "Seance/1.0 (Kiroween 2026 hackathon project; reads public Wayback Machine data)";

export class ArchiveTimeout extends Error {
  constructor() { super("ARCHIVE_TIMEOUT"); }
}

async function get(url: string, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { headers: { "User-Agent": UA }, signal: ctrl.signal, cache: "no-store" });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw new ArchiveTimeout();
    throw e;
  } finally {
    clearTimeout(t);
  }
}

export async function getJSON(url: string, ms = 12_000): Promise<unknown> {
  const res = await get(url, ms);
  if (!res.ok) throw new Error(`ARCHIVE_HTTP_${res.status}`);
  return res.json();
}

// Raw archived HTML, capped at ~600 KB so a huge page can't stall the function.
export async function getHTML(url: string, ms = 12_000): Promise<string> {
  const res = await get(url, ms);
  if (!res.ok) return "";
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < 600_000) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks));
}
