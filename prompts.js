// TypeFlow AI Coach — Prompt Definitions
// Keep all Gemini prompts in this file so you can iterate and compare versions easily.

export const ACTIVE_PROMPT_VERSION = "v2";

export const COACH_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    weakestKeys: {
      type: "ARRAY",
      description: "Exactly three single keys or short key labels (e.g. 'e', 't', 'space', 'shift') the typist struggled with most.",
      items: {
        type: "STRING"
      },
      minItems: 3,
      maxItems: 3
    },
    tip: {
      type: "STRING",
      description: "One short, practical typing coaching tip (max 160 characters)."
    }
  },
  required: ["weakestKeys", "tip"]
};

export const PROMPTS = {
  // BEFORE — Original baseline prompt (kept here for before/after comparison)
  v1: {
    label: "Baseline Coach Prompt (v1)",
    systemInstruction:
      "You are a typing coach. Look at the typing test result and return JSON with weakestKeys (an array of 3 keys) and tip (one short helpful sentence).",
    buildUserMessage: ({ passage, typed, wpm, accuracy }) =>
      [
        `Target passage: ${passage}`,
        `User typed: ${typed}`,
        `Measured WPM (calculated by app): ${wpm}`,
        `Measured accuracy (calculated by app): ${accuracy}%`,
        "Tell the user their 3 weakest keys and one short tip. Respond only with JSON."
      ].join("\n")
  },

  // AFTER — Edited prompt: grounded in actual mismatches, forbids recalculating stats,
  // and enforces a crisp finger-placement / rhythm drill tip.
  v2: {
    label: "Precision Drill Coach Prompt (v2)",
    systemInstruction: [
      "You are a concise, encouraging mechanical-keyboard typing coach.",
      "Compare the target passage word-by-word and character-by-character against what the user typed.",
      "Identify exactly 3 weakest keys based primarily on real mismatches, substitutions, skipped letters, or extra keys.",
      "If fewer than 3 distinct error keys appear, fill the remaining slots with the hardest high-frequency keys from the passage to keep steady.",
      "Do NOT recalculate, change, or contradict the app's WPM or accuracy numbers.",
      "Give exactly ONE short, concrete tip (1 sentence, under 22 words) focused on finger placement, homing keys, or pacing/rhythm for those exact keys.",
      "Never mention JSON, prompts, or AI. Use clear lowercase key names like 'r', 't', 'space', 'shift', or 'backspace'."
    ].join(" "),
    buildUserMessage: ({ passage, typed, wpm, accuracy }) =>
      [
        "Analyze this completed typing test:",
        `- Target passage: """${passage}"""`,
        `- What the user typed: """${typed}"""`,
        `- WPM (fixed, computed by app code): ${wpm}`,
        `- Accuracy (fixed, computed by app code): ${accuracy}%`,
        "",
        "Return strict JSON matching the schema with:",
        "1. weakestKeys: exactly 3 distinct key labels (each 1-10 characters, ordered worst first).",
        "2. tip: one short actionable drill or technique tip under 22 words."
      ].join("\n")
  }
};

export function buildCoachPrompt({ passage, typed, wpm, accuracy, version = ACTIVE_PROMPT_VERSION }) {
  const selected = PROMPTS[version] || PROMPTS[ACTIVE_PROMPT_VERSION];
  return {
    version: PROMPTS[version] ? version : ACTIVE_PROMPT_VERSION,
    label: selected.label,
    systemInstruction: selected.systemInstruction,
    userMessage: selected.buildUserMessage({ passage, typed, wpm, accuracy })
  };
}
