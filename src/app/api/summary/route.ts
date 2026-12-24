import { buildFixedParts, checkSummary, isSummaryFacts, systemPrompt, tidySummary, userPrompt, type SummaryFacts } from "@/lib/ai/summary";

/**
 * POST /api/summary: plain-language comparison of the options for next spring, written by Gemini.
 * The API key stays on the server (GEMINI_API_KEY in .env.local / Vercel env vars).
 */

/** Room for Gemini retries and fallbacks (Vercel Hobby allows up to 60 s per function). */
export const maxDuration = 60;

/**
 * Models tried in order. On 25 Nov 2026 production saw gemini-3.5-flash-lite answer 503 ("overloaded") several times
 * in a row while gemini-flash-lite-latest answered in about 1 s, so a busy model falls through to the next one.
 * Larger flash models were left out: they timed out (20 s) or were also overloaded in the same test.
 * GEMINI_MODEL, if set, is tried first.
 */
const MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite"];
const MAX_BODY = 20_000;
/** Whole Gemini budget per request: a little less than the browser waits (RotationSummary.tsx), so an answer is never thrown away. */
const BUDGET_MS = 22_000;

/** GET /api/summary: whether a Gemini key is set on this server. Says yes or no, never the key. */
export function GET(): Response {
  return json({ ready: !!process.env.GEMINI_API_KEY }, 200);
}

export async function POST(req: Request): Promise<Response> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) console.error("GEMINI_API_KEY is not set for this environment");
  if (!key) return json({ error: "The summary is not set up on this server (no Gemini API key)." }, 503);

  const body = await req.text();
  if (body.length > MAX_BODY) return json({ error: "Request too large." }, 413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  if (!isSummaryFacts(parsed)) return json({ error: "Bad request." }, 400);
  // Sources and limits are fixed on the server, so a client cannot widen the allowed source list.
  const language = parsed.language === "ru" || parsed.language === "kk" ? parsed.language : "en";
  const facts: SummaryFacts = { ...parsed, language, ...buildFixedParts(language) };
  const system = systemPrompt(language);

  const models = [...new Set([process.env.GEMINI_MODEL, ...MODELS].filter((m): m is string => !!m))];
  const deadline = Date.now() + BUDGET_MS;
  // Up to 2 attempts: if the first answer fails the fact check, ask again once, naming what failed.
  let feedback = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const raw = await generate(key, models, system, userPrompt(facts) + feedback, deadline);
    if ("error" in raw) return json({ error: raw.error }, 502);
    const r = { ...raw, text: tidySummary(raw.text) };
    const problems = checkSummary(r.text, facts);
    if (!problems.length) return json({ text: r.text, model: r.model, created: new Date().toISOString().slice(0, 10) }, 200);
    console.error(`Gemini summary rejected (attempt ${attempt}, ${r.model}): ${problems.join("; ")}`);
    feedback = `\n\nYour previous answer was rejected because it ${problems.join("; ")}. Follow the rules exactly.`;
  }
  return json({ error: "The AI summary did not pass our fact check, so it is not shown. The table has the facts." }, 422);
}

/** Gemini answers these when it is busy (seen in production: 503 "overloaded"); another try or model may work. */
const TRANSIENT = new Set([429, 500, 502, 503, 504]);
/** Tries per model, with this pause before the 2nd try. */
const TRIES_PER_MODEL = 2;
const PAUSE_MS = 800;

async function generate(
  key: string,
  models: string[],
  system: string,
  prompt: string,
  deadline: number,
): Promise<{ text: string; model: string } | { error: string }> {
  let lastStatus: number | null = null;
  for (const model of models) {
    for (let t = 0; t < TRIES_PER_MODEL; t++) {
      const left = deadline - Date.now();
      if (left < 2_000) return { error: "Gemini is busy right now. Try again in a minute." };
      if (t > 0) await new Promise((r) => setTimeout(r, PAUSE_MS));
      let res: Response;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
          }),
          signal: AbortSignal.timeout(Math.min(12_000, left - 1_000)),
        });
      } catch {
        console.error(`Gemini timeout or network error for model ${model} (try ${t + 1})`);
        continue;
      }
      if (res.ok) {
        const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
        if (text) return { text, model };
        console.error(`Gemini returned no text for model ${model}`);
        break; // empty answer: move on to the next model
      }
      lastStatus = res.status;
      // Log status only; never log the key or the full response.
      console.error(`Gemini HTTP ${res.status} for model ${model} (try ${t + 1})`);
      if (!TRANSIENT.has(res.status)) break; // e.g. 404 model not available for this key: next model
    }
  }
  return { error: lastStatus ? `Gemini is busy right now (HTTP ${lastStatus}). Try again in a minute.` : "Could not reach Gemini in time. Try again." };
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
