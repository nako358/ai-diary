import { useState } from "react";
import { api, fmtDate, newId, ymd } from "../data";

export default function Tasks({ uid, tasks }) {
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  if (!tasks) return <p className="note">読み込み中…</p>;
  const a = api(uid);
  const today = ymd();
  // 未完了が先。その中では期限が近い順、期限なしは最後
  const dk = (t) => t.due || "9999";
  const list = [...tasks].sort((x, y) => x.done - y.done || dk(x).localeCompare(dk(y)));
  const done = tasks.filter((t) => t.done);

  async function add(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    await a.saveTask({ id: newId("t"), text: t, due: due || null, done: false, entryId: null, date: today, createdAt: Date.now() });
    setText("");
    setDue("");
  }

  return (
    <section>
      <h2 className="sec">タスク</h2>
      <form className="add" onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="日記を書かずにタスクを足す" maxLength={60} />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="期限" />
        <button className="pri">追加</button>
      </form>
      {list.length === 0 && <p className="note">日記を書くと、やることがここに集まります。</p>}
      {list.map((t) => {
        const over = !t.done && t.due && t.due < today;
        return (
          <div key={t.id} className={"task" + (t.done ? " done" : "")}>
            <input
              id={"c-" + t.id}
              type="checkbox"
              checked={!!t.done}
              onChange={(e) => a.updateTask(t.id, { done: e.target.checked })}
            />
            <label className="tt" htmlFor={"c-" + t.id}>
              {t.text}
            </label>
            <input
              type="date"
              className={"due" + (over ? " over" : "")}
              value={t.due || ""}
              onChange={(e) => a.updateTask(t.id, { due: e.target.value || null })}
              aria-label={t.text + "の期限"}
            />
            <small>{t.entryId ? fmtDate(t.date) + "の日記から" : "自分で追加"}</small>
            {t.done && (
              <button className="ghost tiny" onClick={() => a.deleteTask(t.id)}>
                消す
              </button>
            )}
          </div>
        );
      })}
      {done.length > 0 && (
        <div className="rawbar">
          <button className="ghost" onClick={() => Promise.all(done.map((t) => a.deleteTask(t.id)))}>
            完了したタスクをまとめて消す（{done.length}件）
          </button>
        </div>
      )}
    </section>
  );
}
