import { useState } from "react";
import { api, ago, fmtDate, ymd } from "../data";

export const TYPES = {
  event: ["出来事", "#3b6cf0"],
  person: ["人物", "#9a5cf0"],
  emotion: ["気持ち", "#ff6247"],
  task: ["タスク", "#d99a00"],
  learning: ["学び", "#12a088"],
  number: ["数値", "#6b7090"],
};
const FRAG_TYPES = Object.entries(TYPES).filter(([k]) => k !== "task");
const show = (v) => (v === true ? "はい" : v === false ? "いいえ" : String(v));
const p2 = (n) => String(n).padStart(2, "0");

/* ---------- カレンダーの印 ---------- */
const SHAPES = {
  dot: ["●", "点"],
  check: ["✓", "チェック"],
  star: ["★", "星"],
  heart: ["♥", "ハート"],
  flower: ["✿", "花"],
};
const COLORS = [
  "#ff6247",
  "#3b6cf0",
  "#12a088",
  "#9a5cf0",
  "#e85a9b",
  "#d99a00",
];
const moodColor = (v) => (v <= 3 ? "#3b6cf0" : v <= 6 ? "#d99a00" : "#ff6247");

function Mark({ mark, day = {}, moods }) {
  // その日だけの指定があれば優先し、なければいつもの印
  const s = day.shape || mark.shape;
  const shape = SHAPES[s] ? s : "dot";
  let color = day.color || mark.color;
  if (color === "mood")
    color = moods.length
      ? moodColor(moods.reduce((x, y) => x + y, 0) / moods.length)
      : "#8a8da8";
  else if (!COLORS.includes(color)) color = COLORS[0];
  return (
    <i
      className={"mk" + (shape === "dot" ? " dot" : "")}
      style={{ color }}
      aria-hidden="true"
    >
      {SHAPES[shape][0]}
    </i>
  );
}

function DayMark({ day, mark, moods, onChange }) {
  const [open, setOpen] = useState(false);
  const toggle = (key, v) => {
    const next = { ...day };
    if (next[key] === v) delete next[key];
    else next[key] = v;
    onChange(next);
  };
  return (
    <details
      className="daymk"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        この日の印 <Mark mark={mark} day={day} moods={moods} />
      </summary>
      <div className="body">
        <div className="mkrow">
          <span className="note">形</span>
          {Object.entries(SHAPES).map(([k, [g, l]]) => (
            <button
              key={k}
              className="sw"
              aria-pressed={day.shape === k}
              aria-label={l}
              onClick={() => toggle("shape", k)}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="mkrow">
          <span className="note">色</span>
          {COLORS.map((c, i) => (
            <button
              key={c}
              className="sw"
              style={{ color: c }}
              aria-pressed={day.color === c}
              aria-label={"色" + (i + 1)}
              onClick={() => toggle("color", c)}
            >
              ●
            </button>
          ))}
        </div>
        {day.shape || day.color ? (
          <button className="ghost" onClick={() => onChange({})}>
            いつもの印に戻す
          </button>
        ) : (
          <p className="note">
            この日だけ印を変えられます。選ばなかったほうは、いつもの印のままです。
          </p>
        )}
      </div>
    </details>
  );
}

function MarkSettings({ mark, onChange }) {
  return (
    <details className="mkset">
      <summary>印の形と色を変える</summary>
      <div className="mkrow">
        <span className="note">形</span>
        {Object.entries(SHAPES).map(([k, [g, l]]) => (
          <button
            key={k}
            className="sw"
            aria-pressed={mark.shape === k}
            aria-label={l}
            onClick={() => onChange({ ...mark, shape: k })}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="mkrow">
        <span className="note">色</span>
        {COLORS.map((c, i) => (
          <button
            key={c}
            className="sw"
            style={{ color: c }}
            aria-pressed={mark.color === c}
            aria-label={"色" + (i + 1)}
            onClick={() => onChange({ ...mark, color: c })}
          >
            ●
          </button>
        ))}
        <button
          className="sw wide"
          aria-pressed={mark.color === "mood"}
          onClick={() => onChange({ ...mark, color: "mood" })}
        >
          気分で変える
        </button>
      </div>
      {mark.color === "mood" && (
        <p className="note">
          気分が低い日は青、ふつうの日は黄、高い日はオレンジになります。気分が記録されていない日はグレーです。
        </p>
      )}
    </details>
  );
}

/* ---------- カレンダー ---------- */
function Calendar({ entries, pick, onPick, mark, dayMarks }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const today = ymd();
  const count = {};
  const moods = {};
  entries.forEach((e) => {
    count[e.date] = (count[e.date] || 0) + 1;
    if (e.mood) (moods[e.date] = moods[e.date] || []).push(e.mood);
  });
  const first = new Date(ym.y, ym.m, 1).getDay();
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const move = (d) => {
    const t = new Date(ym.y, ym.m + d, 1);
    setYm({ y: t.getFullYear(), m: t.getMonth() });
  };

  return (
    <div className="cal">
      <div className="calh">
        <button onClick={() => move(-1)} aria-label="前の月">
          ‹
        </button>
        <h3>
          {ym.y}年{ym.m + 1}月
        </h3>
        <button onClick={() => move(1)} aria-label="次の月">
          ›
        </button>
      </div>
      <div className="cg">
        {[..."日月火水木金土"].map((w) => (
          <span key={w} className="wd">
            {w}
          </span>
        ))}
        {Array.from({ length: first }, (_, i) => (
          <span key={"b" + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const k = `${ym.y}-${p2(ym.m + 1)}-${p2(d)}`;
          const c = count[k] || 0;
          return (
            <button
              key={k}
              className={(c ? "has" : "") + (k === today ? " today" : "")}
              disabled={!c}
              aria-pressed={pick === k}
              aria-label={`${ym.m + 1}月${d}日${c ? ` 記録${c}件` : ""}`}
              onClick={() => onPick(pick === k ? null : k)}
            >
              {d}
              {c > 0 && (
                <Mark mark={mark} day={dayMarks[k]} moods={moods[k] || []} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 編集フォーム ---------- */
function EditForm({ e, fields, onCancel, onSave }) {
  const [date, setDate] = useState(e.date);
  const [summary, setSummary] = useState(e.summary || "");
  const [mood, setMood] = useState(e.mood ?? "");
  const [frags, setFrags] = useState(
    (e.fragments || []).map((f) => ({ ...f })),
  );
  const [fv, setFv] = useState({ ...(e.fieldValues || {}) });
  const [busy, setBusy] = useState(false);
  const setFrag = (i, patch) =>
    setFrags(frags.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  async function save() {
    setBusy(true);
    const m = parseInt(mood, 10);
    const values = {};
    fields.forEach((f) => {
      let v = fv[f.name];
      if (v === undefined || v === null || v === "") return;
      if (f.type === "number") {
        v = Number(v);
        if (!Number.isFinite(v)) return;
      } else if (f.type === "bool") v = v === true || v === "true";
      else v = String(v);
      values[f.name] = v;
    });
    // 今は外している項目の値は消さずに残す
    Object.entries(e.fieldValues || {}).forEach(([k, v]) => {
      if (!fields.some((f) => f.name === k)) values[k] = v;
    });
    await onSave({
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : e.date,
      summary: summary.trim() || "（要約なし）",
      mood: Number.isFinite(m) ? Math.max(1, Math.min(10, m)) : null,
      fragments: frags
        .filter((f) => f.text.trim())
        .map((f) => ({ type: f.type, text: f.text.trim() })),
      fieldValues: values,
      editedAt: Date.now(),
    });
    setBusy(false);
  }

  return (
    <div className="edit">
      <label>
        要約
        <textarea
          rows={3}
          value={summary}
          onChange={(ev) => setSummary(ev.target.value)}
        />
      </label>
      <label className="short">
        日付
        <input
          type="date"
          max={ymd()}
          value={date}
          onChange={(ev) => setDate(ev.target.value)}
        />
      </label>
      <label className="short">
        気分（1〜10）
        <input
          type="number"
          min={1}
          max={10}
          value={mood}
          onChange={(ev) => setMood(ev.target.value)}
        />
      </label>
      <div>
        <div className="elab">成分</div>
        {frags.map((f, i) => (
          <div key={i} className="erow">
            <select
              value={f.type}
              onChange={(ev) => setFrag(i, { type: ev.target.value })}
              aria-label="種類"
            >
              {FRAG_TYPES.map(([k, [l]]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <input
              value={f.text}
              maxLength={40}
              onChange={(ev) => setFrag(i, { text: ev.target.value })}
              aria-label="内容"
            />
            <button
              className="ghost"
              onClick={() => setFrags(frags.filter((_, j) => j !== i))}
              aria-label="この成分を消す"
            >
              ×
            </button>
          </div>
        ))}
        <button
          className="ghost"
          onClick={() => setFrags([...frags, { type: "event", text: "" }])}
        >
          ＋ 成分を足す
        </button>
      </div>
      {fields.length > 0 && (
        <div className="egrid">
          {fields.map((f) => {
            const v = fv[f.name];
            const set = (val) => setFv({ ...fv, [f.name]: val });
            return (
              <label key={f.name}>
                {f.name}
                {f.type === "bool" ? (
                  <select
                    value={
                      v === true ? "true" : v === false ? "false" : (v ?? "")
                    }
                    onChange={(ev) => set(ev.target.value)}
                  >
                    <option value="">—</option>
                    <option value="true">はい</option>
                    <option value="false">いいえ</option>
                  </select>
                ) : (
                  <input
                    type={f.type === "number" ? "number" : "text"}
                    step="any"
                    value={v ?? ""}
                    onChange={(ev) => set(ev.target.value)}
                  />
                )}
              </label>
            );
          })}
        </div>
      )}
      <div className="rawbar">
        <button className="pri" onClick={save} disabled={busy}>
          保存
        </button>
        <button className="ghost" onClick={onCancel} disabled={busy}>
          やめる
        </button>
      </div>
    </div>
  );
}

/* ---------- 記録カード ---------- */
function Card({ e, tasks, uid, fields, past }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const today = ymd();
  const locked = e.rawLockUntil && today < e.rawLockUntil;
  const hasRaw = e.raw && e.raw.length > 0;
  const a = api(uid);

  async function delRaw() {
    if (!confirm) return setConfirm(true);
    await a.updateEntry(e.id, { raw: [] });
    setOpen(false);
    setConfirm(false);
  }

  const head = (
    <div className="ch">
      <time>{fmtDate(e.date)}</time>
      <span className="ago">{ago(e.date, today)}</span>
      {e.editedAt && <span className="ago">編集済み</span>}
      {e.mood && (
        <span className="mood">
          気分 {e.mood}
          <span className="mbar">
            <i style={{ width: e.mood * 10 + "%" }} />
          </span>
        </span>
      )}
    </div>
  );

  if (editing)
    return (
      <article className={"card editing" + (past ? " past" : "")}>
        {head}
        <EditForm
          e={e}
          fields={fields}
          onCancel={() => setEditing(false)}
          onSave={async (patch) => {
            await a.updateEntry(e.id, patch);
            // 日付を変えたら、この日記から生まれたタスクの「◯月◯日の日記から」も合わせる
            if (patch.date !== e.date)
              await Promise.all(
                tasks.map((t) => a.updateTask(t.id, { date: patch.date })),
              );
            setEditing(false);
          }}
        />
      </article>
    );

  return (
    <article className={"card" + (past ? " past" : "")}>
      {head}
      <p className="sum">{e.summary}</p>
      <div className="chips">
        {(e.fragments || []).map((f, i) => {
          const [t, c] = TYPES[f.type] || TYPES.event;
          return (
            <span
              key={i}
              className="chip"
              style={{ boxShadow: `inset 3px 0 ${c}` }}
            >
              <b style={{ color: c }}>{t}</b>
              {f.text}
            </span>
          );
        })}
        {tasks.map((t) => (
          <span
            key={t.id}
            className="chip"
            style={{ boxShadow: `inset 3px 0 ${TYPES.task[1]}` }}
          >
            <b style={{ color: TYPES.task[1] }}>タスク</b>
            {t.text}
            {t.done ? " ✓" : ""}
          </span>
        ))}
      </div>
      {Object.keys(e.fieldValues || {}).length > 0 && (
        <div className="fv">
          {Object.entries(e.fieldValues).map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{show(v)}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="rawbar">
        {!hasRaw ? (
          <span className="note">原文は削除済み（記録だけ残っています）</span>
        ) : locked ? (
          <span className="note">
            🔒 原文は {fmtDate(e.rawLockUntil)} まで封印中
          </span>
        ) : (
          <button className="ghost" onClick={() => setOpen(!open)}>
            {open ? "原文を閉じる" : "原文を開く"}
          </button>
        )}
        <button className="ghost" onClick={() => setEditing(true)}>
          記録を直す
        </button>
      </div>
      {open && hasRaw && !locked && (
        <div className="raw">
          {e.raw.map((m, i) => (
            <p key={i} className={m.role === "me" ? "" : "q"}>
              {m.text}
            </p>
          ))}
          <div className="rawbar">
            <button className="ghost danger" onClick={delRaw}>
              {confirm
                ? "本当に原文を消す（記録は残ります）"
                : "原文を消して記録だけ残す"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

/* ---------- 記録タブ ---------- */
export default function Log({
  uid,
  entries,
  tasks,
  fields,
  mark,
  dayMarks = {},
}) {
  const [pick, setPick] = useState(null);
  const [sort, setSort] = useState("edit");
  if (!entries) return <p className="note">読み込み中…</p>;
  if (!entries.length)
    return (
      <p className="note">
        まだ記録はありません。「書く」から今日のことを話してみてください。
      </p>
    );

  const byDate = [...entries].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0),
  );
  const ts = (e) => e.updatedAt || e.createdAt || 0;
  const list =
    sort === "edit" ? [...entries].sort((a, b) => ts(b) - ts(a)) : byDate;
  const today = ymd();
  const past = byDate.filter(
    (e) => e.date.slice(5) === today.slice(5) && e.date < today,
  );
  const dayList = pick ? byDate.filter((e) => e.date === pick) : [];
  const tasksOf = (id) => (tasks || []).filter((t) => t.entryId === id);
  const card = (e, key, isPast) => (
    <Card
      key={key}
      e={e}
      tasks={tasksOf(e.id)}
      uid={uid}
      fields={fields}
      past={isPast}
    />
  );

  return (
    <section>
      {past.length > 0 && (
        <>
          <h2 className="sec">◯年前の今日</h2>
          {past.map((e) => card(e, "p" + e.id, true))}
        </>
      )}
      <h2 className="sec">カレンダー</h2>
      <Calendar
        entries={entries}
        pick={pick}
        onPick={setPick}
        mark={mark}
        dayMarks={dayMarks}
      />
      <MarkSettings
        mark={mark}
        onChange={(m) => api(uid).saveMeta({ mark: m })}
      />
      {pick && (
        <>
          <div className="lh">
            <h2 className="sec">{fmtDate(pick)}の記録</h2>
            <button className="ghost" onClick={() => setPick(null)}>
              閉じる
            </button>
          </div>
          {dayList.length > 0 && (
            <DayMark
              day={dayMarks[pick] || {}}
              mark={mark}
              moods={dayList.map((e) => e.mood).filter(Boolean)}
              onChange={(m) => {
                const next = { ...dayMarks };
                if (m.shape || m.color) next[pick] = m;
                else delete next[pick];
                api(uid).saveMeta({ dayMarks: next });
              }}
            />
          )}
          {dayList.length ? (
            dayList.map((e) => card(e, "d" + e.id))
          ) : (
            <p className="note">この日の記録はありません。</p>
          )}
        </>
      )}
      <div className="lh">
        <h2 className="sec">すべての記録</h2>
        <label className="note">
          並び{" "}
          <select value={sort} onChange={(ev) => setSort(ev.target.value)}>
            <option value="edit">最近編集した順</option>
            <option value="date">日付が新しい順</option>
          </select>
        </label>
      </div>
      {list.map((e) => card(e, e.id))}
    </section>
  );
}
