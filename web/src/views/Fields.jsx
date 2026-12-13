import { useState } from "react";
import { api } from "../data";

const FT = { number: "数値", text: "文章", tag: "タグ", bool: "はい/いいえ" };
const show = (v) => (v === true ? "はい" : v === false ? "いいえ" : String(v));

export default function Fields({ uid, entries, meta }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("number");
  const a = api(uid);
  const sorted = [...(entries || [])].sort((x, y) => x.date.localeCompare(y.date));
  const save = (fields, suggest) => a.saveMeta({ fields, suggest });

  function add(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n || meta.fields.some((f) => f.name === n)) return;
    save([...meta.fields, { name: n, type }], meta.suggest);
    setName("");
  }

  return (
    <section>
      {meta.suggest.length > 0 && (
        <>
          <h2 className="sec">AIからの項目の提案</h2>
          {meta.suggest.map((f, i) => (
            <div key={f.name} className="sug">
              <div>
                <strong>{f.name}</strong>（{FT[f.type] || f.type}）<small>{f.reason}</small>
              </div>
              <button
                className="pri"
                onClick={() => save([...meta.fields, { name: f.name, type: f.type }], meta.suggest.filter((_, j) => j !== i))}
              >
                育てる
              </button>
              <button className="ghost" onClick={() => save(meta.fields, meta.suggest.filter((_, j) => j !== i))}>
                今はいい
              </button>
            </div>
          ))}
        </>
      )}
      <h2 className="sec">記録している項目</h2>
      <p className="note">日記を書くと、AIがここにある項目の値を自動で拾います。よく出る話題があれば、AIが新しい項目を提案します。</p>
      {meta.fields.map((f, i) => {
        const vals = sorted.map((e) => (e.fieldValues || {})[f.name]).filter((v) => v !== undefined && v !== null && v !== "");
        const nums = f.type === "number" ? vals.map(Number).filter(Number.isFinite).slice(-21) : [];
        const mx = Math.max(1, ...nums);
        return (
          <div key={f.name} className="frow">
            <div>
              <h3>{f.name}</h3>
              <span className="ty">
                {FT[f.type] || f.type} · {vals.length}件の記録
              </span>
            </div>
            <button className="ghost" onClick={() => save(meta.fields.filter((_, j) => j !== i), meta.suggest)}>
              外す
            </button>
            {nums.length > 0 && (
              <div className="spark" aria-label={f.name + "の推移"}>
                {nums.map((n, j) => (
                  <i key={j} style={{ height: Math.max(6, (n / mx) * 100) + "%" }} title={String(n)} />
                ))}
              </div>
            )}
            {f.type !== "number" && vals.length > 0 && (
              <div className="note full">最近: {vals.slice(-3).map(show).join(" / ")}</div>
            )}
          </div>
        );
      })}
      <form className="add" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="新しい項目（例: 読んだ本）" maxLength={20} />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {Object.entries(FT).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <button className="pri">追加</button>
      </form>
    </section>
  );
}
