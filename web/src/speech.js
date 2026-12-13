// 音声入力（ブラウザ標準のWeb Speech API。無料、Chrome系で日本語対応）
import { useEffect, useRef, useState } from "react";

const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const speechSupported = !!SR;

export function useSpeech({ onPartial, onFinal }) {
  const rec = useRef(null);
  const [listening, setListening] = useState(false);
  const cb = useRef({ onPartial, onFinal });
  cb.current = { onPartial, onFinal };

  useEffect(() => () => rec.current?.abort(), []);

  function start() {
    if (!SR || listening) return;
    const r = new SR();
    r.lang = "ja-JP";
    r.interimResults = true;
    r.continuous = true;
    r.onresult = (ev) => {
      let partial = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) cb.current.onFinal(t);
        else partial += t;
      }
      cb.current.onPartial(partial);
    };
    r.onend = () => {
      setListening(false);
      cb.current.onPartial("");
    };
    r.onerror = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }
  const stop = () => rec.current?.stop();
  return { listening, start, stop };
}
