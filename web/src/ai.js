// AIの呼び出しをまとめたファイル。
// 無料枠（Workerを経由）と、自分のAPIキー（ブラウザから各社へ直接）を同じ complete() で呼べる。
import { auth } from "./firebase";

export const FREE = {
  "workers-ai": {
    label: "Cloudflare Workers AI",
    note: "送った日記は学習に使われません。日本語の質はモデル次第です。",
  },
  "gemini-free": {
    label: "Gemini（無料枠）",
    note: "日本語の質は高めですが、無料枠では送った内容が製品改善に使われる可能性があります。",
    warn: true,
  },
};

export const BYOK = {
  anthropic: { label: "Claude（Anthropic）", model: "claude-haiku-5-5", keyUrl: "https://console.anthropic.com" },
  openai: { label: "GPT（OpenAI）", model: "", keyUrl: "https://platform.openai.com" },
  gemini: { label: "Gemini（Google）", model: "", keyUrl: "https://aistudio.google.com" },
};

/* ---------- 設定（この端末のlocalStorageだけに保存。Firestoreには送らない） ---------- */
const SK = "aidiary.ai.v1";
const SK_SESSION = "aidiary.ai.keys";
export const defaultSettings = {
  mode: "free", // "free" | "byok"
  free: "workers-ai",
  byok: "anthropic",
  models: { anthropic: BYOK.anthropic.model, openai: "", gemini: "" },
  keys: { anthropic: "", openai: "", gemini: "" },
  rememberKeys: false, // falseならキーはタブを閉じると消える
};
export function loadSettings() {
  try {
    const s = { ...defaultSettings, ...JSON.parse(localStorage.getItem(SK) || "{}") };
    s.models = { ...defaultSettings.models, ...s.models };
    const store = s.rememberKeys ? localStorage : sessionStorage;
    s.keys = { ...defaultSettings.keys, ...JSON.parse(store.getItem(SK_SESSION) || "{}") };
    return s;
  } catch {
    return { ...defaultSettings };
  }
}
export function saveSettings(s) {
  const { keys, ...rest } = s;
  try {
    localStorage.setItem(SK, JSON.stringify(rest));
    localStorage.removeItem(SK_SESSION);
    sessionStorage.removeItem(SK_SESSION);
    (s.rememberKeys ? localStorage : sessionStorage).setItem(SK_SESSION, JSON.stringify(keys));
  } catch {}
}
export function describe(s) {
  return s.mode === "free" ? FREE[s.free].label + "（無料）" : BYOK[s.byok].label + "（自分のアカウント）";
}

/* ---------- 呼び出し ---------- */
export class AIError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

export async function complete(s, prompt) {
  if (s.mode === "free") return viaWorker(s.free, prompt);
  const p = s.byok;
  const key = s.keys[p];
  const model = s.models[p];
  if (!key) throw new AIError("AI設定でAPIキーを入力してください", "no_key");
  if (!model) throw new AIError("AI設定でモデル名を入力してください", "no_model");
  if (p === "anthropic") return anthropic(key, model, prompt);
  if (p === "openai") return openai(key, model, prompt);
  return gemini(key, model, prompt);
}

export async function quota() {
  const u = auth.currentUser;
  if (!u) return null;
  try {
    const r = await fetch(import.meta.env.VITE_WORKER_URL + "/api/quota", {
      headers: { Authorization: "Bearer " + (await u.getIdToken()) },
    });
    return r.ok ? r.json() : null;
  } catch {
    return null;
  }
}

async function viaWorker(provider, prompt) {
  const u = auth.currentUser;
  if (!u) throw new AIError("ログインしてください", "unauthenticated");
  const r = await fetch(import.meta.env.VITE_WORKER_URL + "/api/complete", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer " + (await u.getIdToken()) },
    body: JSON.stringify({ provider, prompt }),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 429 && j.error === "daily_limit")
    throw new AIError("今日の無料枠を使い切りました。明日になるか、自分のAPIキーに切り替えてください", "daily_limit");
  if (!r.ok) throw new AIError(j.message || "AIの呼び出しに失敗しました", j.error);
  return { text: j.text, remaining: j.remaining };
}

async function anthropic(key, model, prompt) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      // ブラウザから直接呼ぶために必要なヘッダー（キーは自分の端末にしかない前提）
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({ model, max_tokens: 1500, messages: [{ role: "user", content: prompt }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AIError(j?.error?.message || "Claudeの呼び出しに失敗しました", "provider");
  return { text: (j.content || []).map((c) => c.text || "").join("") };
}

async function openai(key, model, prompt) {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AIError(j?.error?.message || "GPTの呼び出しに失敗しました", "provider");
  return { text: j.choices?.[0]?.message?.content || "" };
}

async function gemini(key, model, prompt) {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    }
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AIError(j?.error?.message || "Geminiの呼び出しに失敗しました", "provider");
  return { text: (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("") };
}

/* ---------- プロンプト ---------- */
const transcript = (chat) =>
  chat.map((m) => (m.role === "me" ? "ユーザー: " : "聞き手: ") + m.text).join("\n");

export function interviewPrompt(chat) {
  return `あなたは日記アプリの聞き手です。ユーザーが今日のことを話しています。日本語で2文以内で返答してください。1文目で短く受け止め、2文目で「誰と・どこで」「そのときの気持ち」「明日やること」「学んだこと」「睡眠や勉強時間などの数値」のうち、まだ聞けていないものを1つだけ質問します。アドバイスや説教はしません。もう十分聞けていれば、質問の代わりに「今日を記録する」を押すよう軽く促してください。返答の文だけを出力してください。

会話:
${transcript(chat)}
聞き手:`;
}

export function extractPrompt(chat, fields, today) {
  return `あなたは日記を「あとで読み返して恥ずかしくない記録」に整理するアシスタントです。以下の会話から、ユーザーの1日を構造化してください。
ルール:
- summary: 第三者目線で事実中心に2〜3文。「この日は」で始める。原文の口調・誇張・ネットスラング・感情的な言い回しは引用せず、落ち着いた言葉に言い換える。
- mood: 1〜10の整数（読み取れなければnull）
- fragments: type は event(出来事) / person(人物) / emotion(気持ち) / learning(学び・気づき) / number(数値) のいずれか。text は20字以内。
- tasks: これからやること。text と due(YYYY-MM-DD か null)。この日記の日付は${today}（「明日」などはこの日付を基準にする）。
- fieldValues: 次の既存項目について、会話から値が分かるものだけ入れる（number型は数値、bool型はtrue/false）。項目: ${JSON.stringify(fields)}
- suggestedFields: 今後も繰り返し記録すると役立ちそうな新しい項目があれば最大2つ。{name, type(number|text|tag|bool), reason(30字以内)}。既存項目と重複させない。なければ空配列。
JSONだけを出力し、説明文やコードブロックは付けない:
{"summary":"","mood":null,"fragments":[],"tasks":[],"fieldValues":{},"suggestedFields":[]}

会話:
${transcript(chat)}`;
}

export function parseJSON(text) {
  const m = String(text || "").match(/\{[\s\S]*\}/);
  if (!m) throw new AIError("AIの出力を読み取れませんでした", "parse");
  try {
    return JSON.parse(m[0]);
  } catch {
    throw new AIError("AIの出力を読み取れませんでした", "parse");
  }
}
