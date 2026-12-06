// Tiny database on Upstash Redis (add it from Vercel Marketplace > Storage).
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const run = async (cmds) => {
  const r = await fetch(URL_ + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + TOK }, body: JSON.stringify(cmds) });
  return (await r.json()).map((x) => x.result);
};
const parse = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!URL_ || !TOK) return res.status(500).json({ error: "database not configured" });
  const { op, coll, id, data } = req.body || {};
  const owner = req.headers["x-owner-pass"] === (process.env.OWNER_PASS || "12345678");
  if (!["players", "chats", "ids"].includes(coll)) return res.status(400).json({ error: "bad collection" });
  if (op !== "list" && !/^[\w.-]{1,120}$/.test(id || "")) return res.status(400).json({ error: "bad id" });
  const key = "cm:" + coll + ":" + id;
  if (op === "get") {
    if (coll === "chats" && !owner) return res.status(403).json({ error: "forbidden" });
    const v = parse((await run([["GET", key]]))[0]);
    return res.json({ exists: !!v, data: v });
  }
  if (op === "set" || op === "update") {
    let out = data || {};
    if (JSON.stringify(out).length > 5000) return res.status(413).json({ error: "too big" });
    if (op === "update") out = { ...(parse((await run([["GET", key]]))[0]) || {}), ...out };
    await run([["SET", key, JSON.stringify(out)], ["SADD", "cm:idx:" + coll, id]]);
    return res.json({ ok: true });
  }
  if (op === "list") {
    if (!owner) return res.status(403).json({ error: "forbidden" });
    const ids = ((await run([["SMEMBERS", "cm:idx:" + coll]]))[0] || []).slice(-800);
    if (!ids.length) return res.json({ docs: [] });
    const vals = (await run([["MGET", ...ids.map((i) => "cm:" + coll + ":" + i)]]))[0] || [];
    return res.json({ docs: ids.map((i, n) => ({ id: i, data: parse(vals[n]) })).filter((d) => d.data) });
  }
  res.status(400).json({ error: "bad op" });
};
