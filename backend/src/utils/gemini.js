const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

async function callGemini({
  prompt,
  systemInstruction,
  json = false,
  temperature = 0.2,
  timeoutMs = 8000,
  model = DEFAULT_MODEL,
  apiKey = process.env.GEMINI_API,
}) {
  if (!apiKey) {
    throw new Error("GEMINI_API is not configured in environment");
  }

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature,
      ...(json ? { responseMimeType: "application/json" } : {}),
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    const err = new Error(`Gemini API error (${response.status}): ${errText.slice(0, 200)}`);
    err.statusCode = response.status;
    throw err;
  }

  const data = await response.json();
  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim() || "";

  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  return text;
}

async function generateGeminiJson(options) {
  const raw = await callGemini({ ...options, json: true });
  return JSON.parse(raw);
}

module.exports = {
  callGemini,
  generateGeminiJson,
};
