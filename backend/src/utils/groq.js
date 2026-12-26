const DEFAULT_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

async function callGroq({
  prompt,
  systemInstruction,
  temperature = 0.6,
  timeoutMs = 6000,
  model = DEFAULT_MODEL,
  apiKey = process.env.GROQ_API_KEY,
}) {
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured in environment");
  }

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: "system", content: systemInstruction });
  }
  messages.push({ role: "user", content: prompt });

  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    const err = new Error(`Groq API error (${response.status}): ${errText.slice(0, 200)}`);
    err.statusCode = response.status;
    throw err;
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim() || "";

  if (!text) {
    throw new Error("Groq returned an empty response");
  }

  return text;
}

module.exports = {
  callGroq,
};
