// AI日記 — 無料枠AIの中継サーバー（Cloudflare Workers）
// 役割: APIキーを隠す / Firebaseログイン済みの人だけ通す / 1人1日あたりの回数を制限する
import { createRemoteJWKSet, jwtVerify } from "jose";

const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

export default {
  async fetch(req, env) {
    const cors = corsHeaders(req, env);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(req.url);
    try {
      if (url.pathname === "/api/complete" && req.method === "POST") {
        const uid = await verify(req, env);
        const { provider, prompt } = await req.json();
        if (typeof prompt !== "string" || !prompt || prompt.length > 20000) {
          return json({ error: "bad_request" }, 400, cors);
        }
        const left = await consume(env, uid);
        if (left < 0) return json({ error: "daily_limit", remaining: 0 }, 429, cors);

        let text;
        if (provider === "gemini-free") text = await gemini(env, prompt);
        else text = await workersAI(env, prompt);
        return json({ text, remaining: left }, 200, cors);
      }

      if (url.pathname === "/api/quota" && req.method === "GET") {
        const uid = await verify(req, env);
        const used = Number((await env.QUOTA.get(key(uid))) || 0);
        return json({ remaining: Math.max(0, limit(env) - used), limit: limit(env) }, 200, cors);
      }

      return json({ error: "not_found" }, 404, cors);
    } catch (e) {
      const status = e.status || 500;
      return json({ error: e.code || "server_error", message: status === 500 ? undefined : e.message }, status, cors);
    }
  },
};

/* ---------- 認証: FirebaseのIDトークンを検証 ---------- */
async function verify(req, env) {
  const h = req.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) throw err(401, "unauthenticated", "ログインが必要です");
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
    });
    return payload.sub;
  } catch {
    throw err(401, "unauthenticated", "ログインの有効期限が切れています");
  }
}

/* ---------- 回数制限: 1人1日 DAILY_LIMIT 回（UTCの日付で区切る） ---------- */
const limit = (env) => Number(env.DAILY_LIMIT || 20);
const key = (uid) => `q:${uid}:${new Date().toISOString().slice(0, 10)}`;
async function consume(env, uid) {
  const k = key(uid);
  const used = Number((await env.QUOTA.get(k)) || 0);
  if (used >= limit(env)) return -1;
  await env.QUOTA.put(k, String(used + 1), { expirationTtl: 60 * 60 * 48 });
  return limit(env) - used - 1;
}

/* ---------- AI呼び出し ---------- */
async function workersAI(env, prompt) {
  const model = env.WORKERS_AI_MODEL || "@cf/meta/llama-3.1-8b-instruct";
  const r = await env.AI.run(model, {
    messages: [{ role: "user", content: prompt }],
    max_tokens: 1500,
  });
  // モデルによって返り値の形が違うので吸収する
  const t =
    r?.response ??
    r?.output_text ??
    r?.choices?.[0]?.message?.content ??
    r?.result?.response;
  if (typeof t !== "string") throw err(502, "ai_error", "AIの応答を読み取れませんでした");
  return t;
}

async function gemini(env, prompt) {
  if (!env.GEMINI_API_KEY) throw err(503, "not_configured", "Geminiの無料枠は設定されていません");
  const model = env.GEMINI_MODEL;
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    }
  );
  if (r.status === 429) throw err(429, "provider_limit", "Geminiの無料枠の上限に達しました");
  if (!r.ok) throw err(502, "ai_error", "Geminiの呼び出しに失敗しました");
  const j = await r.json();
  const t = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
  if (!t) throw err(502, "ai_error", "Geminiの応答が空でした");
  return t;
}

/* ---------- 小物 ---------- */
function err(status, code, message) {
  return Object.assign(new Error(message), { status, code });
}
function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...cors },
  });
}
function corsHeaders(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed[0] || "",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
