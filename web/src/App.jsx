import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, login, logout } from "./firebase";
import { useDiary } from "./data";
import { loadSettings, saveSettings, describe, quota } from "./ai";
import Write from "./views/Write";
import Log from "./views/Log";
import Tasks from "./views/Tasks";
import Fields from "./views/Fields";
import Settings from "./views/Settings";

const TABS = [
  ["write", "書く"],
  ["log", "記録"],
  ["tasks", "タスク"],
  ["fields", "項目"],
  ["ai", "AI設定"],
];

export default function App() {
  const [user, setUser] = useState(undefined);
  const [tab, setTab] = useState("write");
  const [settings, setSettingsState] = useState(loadSettings);
  const [remaining, setRemaining] = useState(null);
  const { entries, tasks, meta } = useDiary(user?.uid);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (user && settings.mode === "free") quota().then((q) => q && setRemaining(q.remaining));
  }, [user, settings.mode]);

  const setSettings = (s) => {
    setSettingsState(s);
    saveSettings(s);
  };

  if (user === undefined) return <div className="center">読み込み中…</div>;
  if (!user)
    return (
      <div className="login">
        <h1>AI日記</h1>
        <p>話すように書く → AIが成分に分ける → 恥ずかしくない「記録」として読み返す</p>
        <button className="pri big" onClick={() => login().catch(() => {})}>
          Googleでログイン
        </button>
        <p className="note">日記はあなたのアカウントにだけ保存され、他の人からは見えません。</p>
      </div>
    );

  return (
    <>
      <header>
        <div className="wrap">
          <div className="top">
            <h1>AI日記</h1>
            <button className="ghost light" onClick={logout}>
              ログアウト
            </button>
          </div>
          <div className="pills">
            <button className="pill" onClick={() => setTab("ai")}>
              AI: {describe(settings)}
            </button>
            {settings.mode === "free" && remaining !== null && <span className="pill">今日の残り {remaining} 回</span>}
          </div>
          <nav role="tablist">
            {TABS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        {tab === "write" && (
          <Write
            uid={user.uid}
            meta={meta}
            settings={settings}
            onRemaining={setRemaining}
            onSaved={() => setTab("log")}
            goSettings={() => setTab("ai")}
          />
        )}
        {tab === "log" && <Log uid={user.uid} entries={entries} tasks={tasks} fields={meta.fields} mark={meta.mark} dayMarks={meta.dayMarks} />}
        {tab === "tasks" && <Tasks uid={user.uid} tasks={tasks} />}
        {tab === "fields" && <Fields uid={user.uid} entries={entries} meta={meta} />}
        {tab === "ai" && <Settings settings={settings} setSettings={setSettings} />}
      </main>
    </>
  );
}
