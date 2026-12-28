import {
  ACTIVE_PROMPT_VERSION,
  COACH_RESPONSE_SCHEMA,
  PROMPTS,
  buildCoachPrompt
} from "../prompts.js";

const DEFAULT_MODEL = "gemini-3.8-flash";
const GEMINI_TIMEOUT_MS = 15000;
const MAX_TEXT_LENGTH = 4000;
const MAX_KEY_LABEL_LENGTH = 12;
const MAX_TIP_LENGTH = 220;

function cleanSingleLine(value) {
  return String(value).replace(/[\r\n\t\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

function validateCoachInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Please finish a typing test and try again." };
  }

  const passage = typeof body.passage === "string" ? body.passage.trim().slice(0, MAX_TEXT_LENGTH) : "";
  const typed = typeof body.typed === "string" ? body.typed.trim().slice(0, MAX_TEXT_LENGTH) : "";
  const wpm = Number(body.wpm);
  const accuracy = Number(body.accuracy);

  if (!passage) {
    return { ok: false, error: "No test passage was found. Complete a typing test first." };
  }
  if (!Number.isFinite(wpm) || wpm < 0 || wpm > 400) {
    return { ok: false, error: "Your WPM score looks invalid. Please take another quick test." };
  }
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    return { ok: false, error: "Your accuracy score looks invalid. Please take another quick test." };
  }

  return {
    ok: true,
    data: {
      passage,
      typed,
      wpm: Math.round(wpm),
      accuracy: Math.round(accuracy * 100) / 100
    }
  };
}

function extractCandidateText(geminiPayload) {
  const parts = geminiPayload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((part) => part && !part.thought && typeof part.text === "string")
    .map((part) => part.text)
    .join("")
    .trim();
}

function parseAndValidateCoachReply(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return { ok: false, error: "Empty reply from coach model." };
  }

  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    return { ok: false, error: "Coach reply was not valid JSON." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Coach reply was not a JSON object." };
  }

  if (!Array.isArray(parsed.weakestKeys) || parsed.weakestKeys.length !== 3) {
    return { ok: false, error: "Coach reply must include exactly 3 weakest keys." };
  }

  const weakestKeys = parsed.weakestKeys.map((item) => {
    if (typeof item !== "string") return "";
    return cleanSingleLine(item).slice(0, MAX_KEY_LABEL_LENGTH);
  });

  if (weakestKeys.some((key) => key.length === 0)) {
    return { ok: false, error: "One or more weakest keys were blank or invalid." };
  }

  if (typeof parsed.tip !== "string") {
    return { ok: false, error: "Coach reply did not include a tip." };
  }

  const tip = cleanSingleLine(parsed.tip);
  if (tip.length < 5 || tip.length > MAX_TIP_LENGTH) {
    return { ok: false, error: "Coach tip was empty or unexpectedly long." };
  }

  return {
    ok: true,
    weakestKeys,
    tip
  };
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    return JSON.parse(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(raw);
}

async function callGeminiCoach(input) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error("[coach] GEMINI_API_KEY is not configured in environment variables.");
    return {
      status: 503,
      body: {
        ok: false,
        error: "The typing coach isn't set up yet (missing GEMINI_API_KEY on Vercel). Your typing test still works normally!"
      }
    };
  }

  const rawModel = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const model = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : DEFAULT_MODEL;
  const envVersion = process.env.COACH_PROMPT_VERSION;
  const version = envVersion && Object.hasOwn(PROMPTS, envVersion) ? envVersion : ACTIVE_PROMPT_VERSION;

  const prompt = buildCoachPrompt({ ...input, version });
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey.trim()
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: prompt.systemInstruction }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompt.userMessage }]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: COACH_RESPONSE_SCHEMA,
          temperature: 0.35,
          maxOutputTokens: 1024
        }
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS)
    });
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    console.error("[coach] Gemini request failed:", isTimeout ? "timeout" : err?.message || "network error");
    return {
      status: isTimeout ? 504 : 502,
      body: {
        ok: false,
        error: isTimeout
          ? "The typing coach took too long to reply. Keep practicing and try again in a moment!"
          : "Couldn't reach the typing coach right now. Your test results are safe — feel free to keep typing!"
      }
    };
  }

  if (!response.ok) {
    console.error(`[coach] Gemini API returned HTTP ${response.status}`);
    return {
      status: 502,
      body: {
        ok: false,
        error:
          response.status === 429
            ? "The typing coach is taking a short breather right now (rate limit). Try again in a minute!"
            : "The typing coach ran into a temporary issue. Your test still works normally — try again soon!"
      }
    };
  }

  let geminiPayload;
  try {
    geminiPayload = await response.json();
  } catch {
    console.error("[coach] Failed to parse Gemini HTTP response as JSON.");
    return {
      status: 502,
      body: {
        ok: false,
        error: "The typing coach sent an unreadable reply. Please try again or start your next test!"
      }
    };
  }

  const rawText = extractCandidateText(geminiPayload);
  const validated = parseAndValidateCoachReply(rawText);

  if (!validated.ok) {
    console.error("[coach] Invalid coach payload from Gemini:", validated.error);
    return {
      status: 502,
      body: {
        ok: false,
        error: "The typing coach gave an incomplete tip this time. Your typing test still works — try again!"
      }
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      weakestKeys: validated.weakestKeys,
      tip: validated.tip,
      stats: {
        wpm: input.wpm,
        accuracy: input.accuracy
      },
      promptVersion: prompt.version
    }
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed. Send a POST request after a typing test." });
  }

  try {
    let rawBody;
    try {
      rawBody = await readJsonBody(req);
    } catch {
      return res.status(400).json({ ok: false, error: "Could not read your typing test data. Please try again." });
    }

    const validatedInput = validateCoachInput(rawBody);
    if (!validatedInput.ok) {
      return res.status(400).json({ ok: false, error: validatedInput.error });
    }

    const result = await callGeminiCoach(validatedInput.data);
    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error("[coach] Unexpected handler error:", err?.message || err);
    return res.status(500).json({
      ok: false,
      error: "The typing coach hit an unexpected error. Your typing test still works normally!"
    });
  }
}
