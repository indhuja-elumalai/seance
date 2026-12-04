import { z } from "zod";
import { normalizeSite } from "@/lib/wayback";
import { buildAskMessages, parseReply } from "@/lib/ghost";
import { chatJSON } from "@/lib/ai/openai";
import { rateLimited, reply, oops } from "@/lib/server/guard";

export const maxDuration = 30;

const Body = z.object({
  site: z.string().min(3).max(200),
  question: z.string().trim().min(1).max(300),
  lifespan: z.object({
    firstSeen: z.string().max(10), lastSeen: z.string().max(10),
    years: z.array(z.object({ year: z.number().int(), months: z.number().int().min(0).max(12) })).max(60),
    totalCaptures: z.number().int().min(0), peakYear: z.number().int(),
    status: z.enum(["alive", "fading", "dead"]), diedYear: z.number().int().nullable(), ageYears: z.number().int(),
  }),
  facts: z.object({
    title: z.string().max(200), description: z.string().max(400),
    headings: z.array(z.string().max(200)).max(8), text: z.string().max(4000),
  }),
  history: z.array(z.object({ role: z.enum(["user", "ghost"]), content: z.string().max(800) })).max(16),
});

// Stateless: the browser keeps the conversation and sends back the archived facts.
export async function POST(req: Request) {
  if (rateLimited(req, "ask", 20)) return oops("The spirit is tired. Wait a minute before asking again.", 429, "RATE");
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
    body.site = normalizeSite(body.site);
  } catch {
    return oops("The question could not cross the veil.", 400, "INVALID");
  }
  try {
    return reply(parseReply(await chatJSON(buildAskMessages(body.site, body.lifespan, body.facts, body.history, body.question))));
  } catch (e) {
    console.error("[ask]", e instanceof Error ? e.message : "unknown");
    return reply(parseReply("{}"));
  }
}
