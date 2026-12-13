// Firestoreの読み書き。データはすべて users/{uid}/ の下に置き、本人しか読めない（firestore.rules）。
//   users/{uid}/entries/{id}  日記1日分（原文・要約・成分・項目の値）
//   users/{uid}/tasks/{id}    タスク（日記から生まれたもの＋手で足したもの）
//   users/{uid}/meta/fields   育てている項目とAIからの提案
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, setDoc, deleteDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

export const DEFAULT_FIELDS = [
  { name: "睡眠時間", type: "number" },
  { name: "勉強時間", type: "number" },
];

export const DEFAULT_MARK = { shape: "dot", color: "#ff6247" };

export function useDiary(uid) {
  const [entries, setEntries] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [meta, setMeta] = useState({ fields: DEFAULT_FIELDS, suggest: [], mark: DEFAULT_MARK, dayMarks: {} });

  useEffect(() => {
    if (!uid) return;
    const u1 = onSnapshot(collection(db, "users", uid, "entries"), (s) =>
      setEntries(s.docs.map((d) => ({ ...d.data(), id: d.id })))
    );
    const u2 = onSnapshot(collection(db, "users", uid, "tasks"), (s) =>
      setTasks(s.docs.map((d) => ({ ...d.data(), id: d.id })))
    );
    const u3 = onSnapshot(doc(db, "users", uid, "meta", "fields"), (s) => {
      // まだ保存されていなければ初期項目を表示だけする（勝手に書き込まない）
      if (s.exists())
        setMeta({
          fields: s.data().fields || DEFAULT_FIELDS,
          suggest: s.data().suggest || [],
          mark: { ...DEFAULT_MARK, ...(s.data().mark || {}) },
          dayMarks: s.data().dayMarks || {},
        });
    });
    return () => {
      u1();
      u2();
      u3();
    };
  }, [uid]);

  return { entries, tasks, meta };
}

export const api = (uid) => ({
  // updatedAt は「最近編集した順」の並びに使う
  saveEntry: (e) => setDoc(doc(db, "users", uid, "entries", e.id), { ...e, updatedAt: Date.now() }),
  updateEntry: (id, patch) => updateDoc(doc(db, "users", uid, "entries", id), { ...patch, updatedAt: Date.now() }),
  saveTask: (t) => setDoc(doc(db, "users", uid, "tasks", t.id), t),
  updateTask: (id, patch) => updateDoc(doc(db, "users", uid, "tasks", id), patch),
  deleteTask: (id) => deleteDoc(doc(db, "users", uid, "tasks", id)),
  // mergeFields: 渡したフィールドだけを丸ごと置き換え、ほかのフィールドは残す
  // （項目・提案・印・日付ごとの印を別々に保存しても消し合わず、日付の印を消せばちゃんと消える）
  saveMeta: (m) => setDoc(doc(db, "users", uid, "meta", "fields"), m, { mergeFields: Object.keys(m) }),
});

/* ---------- 日付 ---------- */
const p2 = (n) => String(n).padStart(2, "0");
export const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function fmtDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return `${y}年${m}月${d}日（${"日月火水木金土"[new Date(y, m - 1, d).getDay()]}）`;
}
export function ago(s, today = ymd()) {
  const n = Math.round((new Date(today) - new Date(s)) / 864e5);
  if (n <= 0) return "今日";
  if (n < 30) return n + "日前";
  if (n < 365) return Math.floor(n / 30) + "か月前";
  return Math.floor(n / 365) + "年前";
}
