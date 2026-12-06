// Proxies the game's AI calls to Anthropic (keeps your key secret).
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || !prompt || prompt.length > 8000) return res.status(400).json({ error: "bad prompt" });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.MODEL || "claude-haiku-5-5", max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
  });
  const j = await r.json();
  if (!r.ok) return res.status(502).json({ error: j });
  res.status(200).json({ text: (j.content || []).map((c) => c.text || "").join("") });
};
