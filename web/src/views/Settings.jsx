import { FREE, BYOK } from "../ai";

export default function Settings({ settings: s, setSettings }) {
  const set = (patch) => setSettings({ ...s, ...patch });
  const p = s.byok;

  return (
    <section>
      <h2 className="sec">使うAI</h2>
      <div className="seg" role="radiogroup">
        <button role="radio" aria-checked={s.mode === "free"} onClick={() => set({ mode: "free" })}>
          無料で使う
          <small>設定なしで、すぐに使えます。1日に使える回数に上限があります。</small>
        </button>
        <button role="radio" aria-checked={s.mode === "byok"} onClick={() => set({ mode: "byok" })}>
          自分のAIアカウントで使う
          <small>
            Claude・GPT・Geminiから選べて、回数の制限はありません。
            <br />
            各社のAPIキーが必要です。料金は使った分だけで、ChatGPT PlusやClaude Proなどの月額プランとは別にかかります。
          </small>
        </button>
      </div>

      {s.mode === "free" && (
        <div className="opts">
          {Object.entries(FREE).map(([k, v]) => (
            <label key={k} className={"opt" + (s.free === k ? " on" : "")}>
              <input type="radio" name="free" checked={s.free === k} onChange={() => set({ free: k })} />
              <div>
                <strong>{v.label}</strong>
                <small className={v.warn ? "warn" : ""}>{v.note}</small>
              </div>
            </label>
          ))}
        </div>
      )}

      {s.mode === "byok" && (
        <>
          <div className="opts">
            {Object.entries(BYOK).map(([k, v]) => (
              <label key={k} className={"opt" + (p === k ? " on" : "")}>
                <input type="radio" name="byok" checked={p === k} onChange={() => set({ byok: k })} />
                <div>
                  <strong>{v.label}</strong>
                  <small>{s.keys[k] ? "キー設定済み" : "キー未設定"}</small>
                </div>
              </label>
            ))}
          </div>
          <div className="form">
            <label>
              {BYOK[p].label} のAPIキー
              <input
                type="password"
                autoComplete="off"
                value={s.keys[p]}
                onChange={(e) => set({ keys: { ...s.keys, [p]: e.target.value.trim() } })}
                placeholder="キーを貼り付け"
              />
            </label>
            <label>
              モデル名
              <input
                value={s.models[p]}
                onChange={(e) => set({ models: { ...s.models, [p]: e.target.value.trim() } })}
                placeholder="各社のドキュメントで確認して入力"
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={s.rememberKeys} onChange={(e) => set({ rememberKeys: e.target.checked })} />
              この端末にキーを記憶する（オフならタブを閉じると消えます）
            </label>
            <p className="note">
              キーの取得:{" "}
              <a href={BYOK[p].keyUrl} target="_blank" rel="noreferrer">
                {BYOK[p].keyUrl}
              </a>
            </p>
          </div>
          <div className="info">
            <strong>キーと日記の扱い</strong>
            <p>
              APIキーはこの端末のブラウザにだけ保存され、サーバーやFirestoreには送られません。日記の内容はあなたのブラウザから直接、選んだAIの会社に送られます。
              共用のPCではキーを記憶しないでください。
            </p>
          </div>
        </>
      )}
    </section>
  );
}
