// Supabase Edge Function: AI assistant proxy with multi-provider fallback
// Deploy: supabase functions deploy ai-assistant
// Secrets (set any one or more): GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, ANTHROPIC_API_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MAX_MESSAGE_LENGTH = 800;
const MAX_TOKENS = 500;
const MAX_REPLY_LENGTH = 2000;
const MAX_SUMMARY_LENGTH = 400;
const REQUEST_TIMEOUT_MS = 10_000;
const DAILY_USAGE_LIMIT = 20;
const DEFAULT_COOLDOWN_MS = 60_000;
const ANTHROPIC_VERSION = "2023-06-01";

type AdapterType = "openai" | "anthropic";

type ProviderConfig = {
  name: string;
  url: string;
  key: string | undefined;
  model: string;
  adapter: AdapterType;
};

const PROVIDERS: ProviderConfig[] = [
  {
    name: "gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    key: Deno.env.get("GEMINI_API_KEY"),
    model: Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite",
    adapter: "openai",
  },
  {
    name: "groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    key: Deno.env.get("GROQ_API_KEY"),
    model: Deno.env.get("GROQ_MODEL") ?? "openai/gpt-oss-120b",
    adapter: "openai",
  },
  {
    name: "openrouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    key: Deno.env.get("OPENROUTER_API_KEY"),
    model: Deno.env.get("OPENROUTER_MODEL") ?? "google/gemma-4-31b-it:free",
    adapter: "openai",
  },
  {
    name: "anthropic",
    url: "https://api.anthropic.com/v1/messages",
    key: Deno.env.get("ANTHROPIC_API_KEY"),
    model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-haiku-5-5",
    adapter: "anthropic",
  },
];

type QuestTargets = {
  pushups?: number;
  situps?: number;
  squats?: number;
  steps?: number;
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
  provider?: string;
};

const cooldownUntil = new Map<string, number>();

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
    currentStreak: clampInt(raw?.currentStreak, 0, 3650, 0),
    bestStreak: clampInt(raw?.bestStreak, 0, 3650, 0),
    restMode: ["normal", "half", "rest"].includes(raw?.restMode)
      ? raw.restMode
      : "normal",
    todayTargets: raw?.todayTargets && typeof raw.todayTargets === "object"
      ? {
          pushups: clampInt(raw.todayTargets.pushups, 1, 500, 100),
          situps: clampInt(raw.todayTargets.situps, 1, 500, 100),
          squats: clampInt(raw.todayTargets.squats, 1, 500, 100),
          steps: clampInt(raw.todayTargets.steps, 1, 50000, 10000),
        }
      : undefined,
  };
}

function clampSuggestion(raw: any): Suggestion | null {
  if (!raw || raw.type !== "daily_plan") return null;
  const qtRaw =
    raw.questTargets && typeof raw.questTargets === "object" ? raw.questTargets : {};
  const questTargets: QuestTargets = {};
  const pushups = clampInt(qtRaw.pushups, 0, 500, 0);
  const situps = clampInt(qtRaw.situps, 0, 500, 0);
  const squats = clampInt(qtRaw.squats, 0, 500, 0);
  const steps = clampInt(qtRaw.steps, 0, 50000, 0);
  if (pushups > 0) questTargets.pushups = pushups;
  if (situps > 0) questTargets.situps = situps;
  if (squats > 0) questTargets.squats = squats;
  if (steps > 0) questTargets.steps = steps;

  const difficulty = ["easier", "same", "harder"].includes(raw.difficulty)
    ? raw.difficulty
    : undefined;
  return {
    type: "daily_plan",
    title: clampString(raw.title, 80, "Suggested Plan"),
    summary: clampString(raw.summary, MAX_SUMMARY_LENGTH, "Personalized daily plan."),
    questTargets:
      Object.keys(questTargets).length > 0 ? questTargets : undefined,
    difficulty,
  };
}

function clampResponse(raw: any, provider?: string): SageResponse {
  const reply = clampString(raw?.reply, MAX_REPLY_LENGTH, "[System] No response.");
  const suggestion = raw?.suggestion ? clampSuggestion(raw.suggestion) : null;
  const out: SageResponse = { reply, suggestion };
  if (provider) out.provider = provider;
  return out;
}

function stripCodeFences(text: string) {
  return text.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
}

function parseModelText(text: string, provider: string): SageResponse | null {
  const cleaned = stripCodeFences(text).trim();
  if (!cleaned) return null;
  try {
    const match = cleaned.match(/\{[\s\S]*\}/);
    const jsonText = match ? match[0] : cleaned;
    const parsed = JSON.parse(jsonText);
    return clampResponse(parsed, provider);
  } catch {
    // Defensive: if JSON parsing fails, use raw text as reply with suggestion null.
    return clampResponse({ reply: cleaned, suggestion: null }, provider);
  }
}

function getRetryAfterMs(res: Response) {
  const ra = res.headers.get("retry-after");
  if (!ra) return DEFAULT_COOLDOWN_MS;
  const secs = Number(ra);
  if (Number.isFinite(secs) && secs >= 0) return Math.max(1000, secs * 1000);
  const dateMs = Date.parse(ra);
  if (Number.isFinite(dateMs)) return Math.max(1000, dateMs - Date.now());
  return DEFAULT_COOLDOWN_MS;
}

function buildPrompts(message: string, kind: string, context: any) {
  const system =
    "You are Great Sage in the LEVELS (Solo Leveling-inspired) training app. " +
    "Be concise, motivating, and practical. Analyze provided game context and help with daily tasks/progress. " +
    "Saturday is a half day: all targets and rewards are halved. Sunday is full rest: no targets, EXP, gold, or streak loss; do not suggest quests on Sunday. " +
    "Use currentStreak and bestStreak to encourage consistency without inventing penalties. " +
    "Return ONLY valid JSON with this shape: " +
    '{"reply":"string","suggestion":null|{"type":"daily_plan","title":"string","summary":"string","questTargets":{"pushups":number,"situps":number,"squats":number,"steps":number},"difficulty":"easier"|"same"|"harder"}}. ' +
    "If no plan change is needed, set suggestion to null. Keep reply under 1200 characters.";
  const userPrompt =
    `Kind: ${kind}\n` +
    `User message: ${message}\n` +
    `Game context JSON: ${JSON.stringify(context)}\n` +
    "Respond with JSON only.";
  return { system, userPrompt };
}

async function callOpenAICompatible(
  provider: ProviderConfig,
  system: string,
  userPrompt: string,
): Promise<SageResponse | null> {
  const res = await fetch(provider.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${provider.key}`,
    },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userPrompt },
      ],
      max_tokens: MAX_TOKENS,
      temperature: 0.4,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (res.status === 429) {
    cooldownUntil.set(provider.name, Date.now() + getRetryAfterMs(res));
    return null;
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    console.log(`[ai-assistant] provider=${provider.name} status=${res.status}`);
    return null;
  }
  if (!res.ok || res.status >= 500) return null;

  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) return null;
  return parseModelText(text, provider.name);
}

async function callAnthropicAdapter(
  provider: ProviderConfig,
  system: string,
  userPrompt: string,
): Promise<SageResponse | null> {
  const res = await fetch(provider.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": provider.key!,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: "user", content: userPrompt }],
      temperature: 0.4,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (res.status === 429) {
    cooldownUntil.set(provider.name, Date.now() + getRetryAfterMs(res));
    return null;
  }
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    console.log(`[ai-assistant] provider=${provider.name} status=${res.status}`);
    return null;
  }
  if (!res.ok || res.status >= 500) return null;

  const data = await res.json().catch(() => null);
  const text = data?.content?.[0]?.text;
  if (typeof text !== "string" || !text.trim()) return null;
  return parseModelText(text, provider.name);
}

async function getAIResponse(
  message: string,
  kind: string,
  context: any,
): Promise<SageResponse | null> {
  const { system, userPrompt } = buildPrompts(message, kind, context);
  const now = Date.now();

  for (const provider of PROVIDERS) {
    if (!provider.key) continue;
    const until = cooldownUntil.get(provider.name) ?? 0;
    if (until > now) continue;

    try {
      const result =
        provider.adapter === "anthropic"
          ? await callAnthropicAdapter(provider, system, userPrompt)
          : await callOpenAICompatible(provider, system, userPrompt);
      if (result) return result;
    } catch {
      // network/timeout/abort -> try next provider
      continue;
    }
  }

  return null;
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
    const force = body?.force === true;

    // Daily insight cache: return the cached insight unless a refresh is asked for.
    if (kind === "daily_insight" && !force) {
      const { data: cached } = await supabase
        .from("ai_insight_cache")
        .select("response")
        .eq("user_id", user.id)
        .eq("cache_date", today)
        .eq("kind", kind)
        .maybeSingle();

      if (cached?.response) {
        const cachedProvider =
          typeof cached.response?.provider === "string"
            ? cached.response.provider
            : undefined;
        return json(clampResponse(cached.response, cachedProvider));
      }
    }

    // Per-user daily message cap for chat and task_suggestion (NOT cached daily_insight)
    if (kind === "chat" || kind === "task_suggestion") {
      const { data: usageRows, error: usageErr } = await supabase.rpc(
        "ai_usage_check_and_increment",
        { p_day: today, p_limit: DAILY_USAGE_LIMIT },
      );
      if (usageErr) {
        console.log(`[ai-assistant] usage check failed status=rpc_error`);
      } else {
        const usage = Array.isArray(usageRows) ? usageRows[0] : usageRows;
        if (usage && usage.allowed === false) {
          return json(
            {
              reply:
                "Daily Sage limit reached (20 messages). Try again tomorrow, Hunter.",
              suggestion: null,
            },
            429,
          );
        }
      }
    }

    const response = await getAIResponse(message, kind, context);

    if (!response) {
      return json(
        { reply: "Sage is resting. Try again in a moment.", suggestion: null },
        503,
      );
    }

    // Only cache successful daily insights
    if (kind === "daily_insight") {
      await supabase.from("ai_insight_cache").upsert({
        user_id: user.id,
        cache_date: today,
        kind,
        response,
      });
    }

    return json(response);
  } catch {
    return json(
      { reply: "Sage is resting. Try again in a moment.", suggestion: null },
      503,
    );
  }
});
