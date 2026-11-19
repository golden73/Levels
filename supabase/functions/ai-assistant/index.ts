// Supabase Edge Function: AI assistant proxy (Anthropic)
// Deploy: supabase functions deploy ai-assistant
// Secret required: ANTHROPIC_API_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MODEL = "claude-haiku-5-5"; // configurable constant
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MAX_MESSAGE_LENGTH = 800;
const MAX_TOKENS = 500;
const MAX_REPLY_LENGTH = 2000;
const MAX_SUMMARY_LENGTH = 400;

type QuestTargets = {
  pushups?: number;
  situps?: number;
  squats?: number;
  run_m?: number;
};

type Suggestion = {
  type: "daily_plan";
  title: string;
  summary: string;
  questTargets?: QuestTargets;
  difficulty?: "easier" | "same" | "harder";
};

type SageResponse = {
  reply: string;
  suggestion?: Suggestion | null;
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function clampInt(v: unknown, min: number, max: number, fallback: number) {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampString(v: unknown, max: number, fallback = "") {
  if (typeof v !== "string") return fallback;
  return v.slice(0, max);
}

function clampContext(raw: any) {
  const recent = Array.isArray(raw?.recentDailyExp)
    ? raw.recentDailyExp.slice(-14).map((n: unknown) => {
        const x = typeof n === "number" ? n : Number(n);
        return Number.isFinite(x) ? Math.max(0, Math.min(10000, x)) : 0;
      })
    : [];

  return {
    username: clampString(raw?.username, 40, "Hunter"),
    level: clampInt(raw?.level, 0, 1000, 0),
    xpPercent: Math.max(0, Math.min(100, Number(raw?.xpPercent) || 0)),
    totalExp: Math.max(0, Math.min(1_000_000, Number(raw?.totalExp) || 0)),
    todayQuestMask: /^[01]{4}$/.test(String(raw?.todayQuestMask ?? ""))
      ? String(raw.todayQuestMask)
      : "0000",
    gold: clampInt(raw?.gold, 0, 1_000_000, 0),
    recentDailyExp: recent,
  };
}

function clampSuggestion(raw: any): Suggestion | null {
  if (!raw || raw.type !== "daily_plan") return null;
  const qtRaw = raw.questTargets && typeof raw.questTargets === "object" ? raw.questTargets : {};
  const questTargets: QuestTargets = {
    pushups: clampInt(qtRaw.pushups, 0, 500, 0),
    situps: clampInt(qtRaw.situps, 0, 500, 0),
    squats: clampInt(qtRaw.squats, 0, 500, 0),
    run_m: clampInt(qtRaw.run_m, 0, 50000, 0),
  };
  const difficulty = ["easier", "same", "harder"].includes(raw.difficulty)
    ? raw.difficulty
    : undefined;
  return {
    type: "daily_plan",
    title: clampString(raw.title, 80, "Suggested Plan"),
    summary: clampString(raw.summary, MAX_SUMMARY_LENGTH, "Personalized daily plan."),
    questTargets,
    difficulty,
  };
}

function clampResponse(raw: any): SageResponse {
  const reply = clampString(raw?.reply, MAX_REPLY_LENGTH, "[System] No response.");
  const suggestion = raw?.suggestion ? clampSuggestion(raw.suggestion) : null;
  return { reply, suggestion };
}

function extractJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON in model response");
    return JSON.parse(match[0]);
  }
}

async function callAnthropic(message: string, kind: string, context: any): Promise<SageResponse> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("Missing ANTHROPIC_API_KEY");

  const system =
    "You are Great Sage in the LEVELS (Solo Leveling-inspired) training app. " +
    "Be concise, motivating, and practical. Analyze provided game context and help with daily tasks/progress. " +
    "Return ONLY valid JSON with this shape: " +
    '{"reply":"string","suggestion":null|{"type":"daily_plan","title":"string","summary":"string","questTargets":{"pushups":number,"situps":number,"squats":number,"run_m":number},"difficulty":"easier"|"same"|"harder"}}. ' +
    "If no plan change is needed, set suggestion to null. Keep reply under 1200 characters.";

  const userPrompt =
    `Kind: ${kind}\n` +
    `User message: ${message}\n` +
    `Game context JSON: ${JSON.stringify(context)}\n` +
    "Respond with JSON only.";

  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: "user", content: userPrompt }],
      temperature: 0.4,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const text = data?.content?.[0]?.text ?? "";
  const parsed = extractJson(text);
  return clampResponse(parsed);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const kind = ["chat", "daily_insight", "task_suggestion"].includes(body?.kind)
      ? body.kind
      : "chat";
    const message = clampString(body?.message, MAX_MESSAGE_LENGTH, "").trim() || "Hello";
    const context = clampContext(body?.context ?? {});
    const today = new Date().toISOString().slice(0, 10);

    if (kind === "daily_insight") {
      const { data: cached } = await supabase
        .from("ai_insight_cache")
        .select("response")
        .eq("user_id", user.id)
        .eq("cache_date", today)
        .eq("kind", kind)
        .maybeSingle();

      if (cached?.response) {
        return json(clampResponse(cached.response));
      }
    }

    const response = await callAnthropic(message, kind, context);

    if (kind === "daily_insight") {
      await supabase.from("ai_insight_cache").upsert({
        user_id: user.id,
        cache_date: today,
        kind,
        response,
      });
    }

    return json(response);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Internal error";
    return json({ error: msg }, 500);
  }
});
