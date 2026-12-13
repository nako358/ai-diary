import { useEffect, useRef, useState } from "react";
import { complete, interviewPrompt, extractPrompt, parseJSON } from "../ai";
import { api, ymd, newId } from "../data";
import { useSpeech, speechSupported } from "../speech";

const GREET = "今日はどんな一日でしたか？ 話すように書いてOKです。";
const TYPES = ["event", "person", "emotion", "learning", "number"];
const FT = ["number", "text", "tag", "bool"];

export default function Write({ uid, meta, settings, onRemaining, onSaved, goSettings }) {
  const [chat, setChat] = useState([{ role: "ai", text: GREET }]);
  const [msg, setMsg] = useState("");
  const [partial, setPartial] = useState("");
  const [lock, setLock] = useState("0");
  const [date, setDate] = useState(ymd);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [interview, setInterview] = useState(true);
  const end = useRef(null);
  const sp = useSpeech({
    onPartial: setPartial,
    onFinal: (t) => setMsg((m) => (m ? m + " " : "") + t),
  });

   useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat]);

  async function ask(prompt) {
    const r = await complete(settings, prompt);
    if (r.remaining !== undefined) onRemaining(r.remaining);
    return r.text;
  }

  async function send() {
    const t = msg.trim();
    if (!t || busy) return;
    sp.stop();
    const next = [...chat, { role: "me", text: t }];
    setChat(next);
    setMsg("");
    setNote("");
    if (!interview) return;
    setBusy(true);
    try {
      const reply = (await ask(interviewPrompt(next))).trim();
      setChat([...next, { role: "ai", text: reply || "続けてどうぞ。" }]);
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  }

  async function save() {
    if (!chat.some((m) => m.role === "me")) return setNote("まず何か書いてください");
    setBusy(true);
    setNote("AIが成分に分けています…");
    const today = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ymd();
    let x = {};
    try {
      x = parseJSON(await ask(extractPrompt(chat, meta.fields, today)));
    } catch (e) {
      setNote(e.message + "（原文だけ保存しました）");
    }
    const id = newId("e");
    const ly = Number(lock);
    let rawLockUntil = null;
    if (ly) {
      const d = new Date();
      d.setFullYear(d.getFullYear() + ly);
      rawLockUntil = ymd(d);
    }
    const mood = Number(x.mood);
    const entry = {
      id,
      date: today,
      createdAt: Date.now(),
      raw: chat,
      rawLockUntil,
      summary: typeof x.summary === "string" && x.summary ? x.summary : "（要約なし）",
      mood: Number.isFinite(mood) && x.mood !== null ? Math.max(1, Math.min(10, Math.round(mood))) : null,
      fragments: (Array.isArray(x.fragments) ? x.fragments : [])
        .filter((f) => f && f.text)
        .map((f) => ({ type: TYPES.includes(f.type) ? f.type : "event", text: String(f.text) })),
      fieldValues: x.fieldValues && typeof x.fieldValues === "object" ? x.fieldValues : {},
    };
    const a = api(uid);
    try {
      await a.saveEntry(entry);
      const tasks = (Array.isArray(x.tasks) ? x.tasks : []).filter((t) => t && t.text);
      await Promise.all(
        tasks.map((t, i) =>
          a.saveTask({
            id: id + "t" + i,
            text: String(t.text),
            due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || "") ? t.due : null,
            done: false,
            entryId: id,
            date: today,
            createdAt: Date.now(),
          })
        )
      );
      const sg = (Array.isArray(x.suggestedFields) ? x.suggestedFields : [])
        .filter((f) => f && f.name)
        .filter((f) => !meta.fields.some((k) => k.name === f.name) && !meta.suggest.some((k) => k.name === f.name))
        .map((f) => ({ name: String(f.name), type: FT.includes(f.type) ? f.type : "text", reason: String(f.reason || "") }));
      if (sg.length) await a.saveMeta({ fields: meta.fields, suggest: [...meta.suggest, ...sg] });
      setChat([{ role: "ai", text: GREET }]);
      setDate(ymd());
      setNote("");
      onSaved();
    } catch {
      setNote("保存に失敗しました。通信状態を確認してください");
    }
    setBusy(false);
  }

  return (
    <section>
      <div className="chat" aria-live="polite">
        {chat.map((m, i) => (
          <div key={i} className={"b " + m.role}>
            {m.text}
          </div>
        ))}
        {busy && <div className="b ai">…</div>}
        <div ref={end} />
      </div>
      <div className="inrow">
        <textarea
          rows={2}
          value={msg + (partial ? (msg ? " " : "") + partial : "")}
          onChange={(e) => setMsg(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="今日あったこと、思ったこと…"
        />
        {speechSupported && (
          <button
            className={"mic" + (sp.listening ? " on" : "")}
            aria-label={sp.listening ? "音声入力を止める" : "音声入力"}
            onClick={() => (sp.listening ? sp.stop() : sp.start())}
          >
            🎙
          </button>
        )}
        <button className="pri" onClick={send} disabled={busy}>
          送る
        </button>
      </div>
      <div className="saverow">
        <label className="note">
          <input type="checkbox" checked={interview} onChange={(e) => setInterview(e.target.checked)} /> AIが質問してくる
        </label>
        <label className="note">
          日記の日付{" "}
          <input type="date" value={date} max={ymd()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="note">
          原文の封印{" "}
          <select value={lock} onChange={(e) => setLock(e.target.value)}>
            <option value="0">しない</option>
            <option value="1">1年</option>
            <option value="5">5年</option>
          </select>
        </label>
        <span className="note">
          {note}
          {note.includes("APIキー") || note.includes("モデル名") || note.includes("無料枠") ? (
            <>
              {" "}
              <button className="link" onClick={goSettings}>
                AI設定へ
              </button>
            </>
          ) : null}
        </span>
        <button className="acc" onClick={save} disabled={busy}>
          今日を記録する
        </button>
      </div>
      <p className="note small">「AIが質問してくる」を外すと、AIを使うのは記録するときの1回だけになり、無料枠を節約できます。</p>
    </section>
  );
}
