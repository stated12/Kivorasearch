"use client";
import { useEffect, useRef, useState } from "react";
/** Search box with optional voice input. The microphone is only used after the user taps it; the transcript lands in the box and stays editable before searching. */
export default function VoiceSearch({ defaultValue = "", lang = "en", autoFocus = false }: { defaultValue?: string; lang?: string; autoFocus?: boolean }) {
  const [v, setV] = useState(defaultValue); const [listening, setL] = useState(false); const [ok, setOk] = useState(false); const [err, setErr] = useState(""); const rec = useRef<any>(null);
  useEffect(() => { setOk(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)); }, []);
  function start() {
    setErr(""); const R = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!R) return;
    const r = new R(); r.lang = lang === "hi" ? "hi-IN" : lang === "gu" ? "gu-IN" : "en-IN"; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e: any) => { setV(String(e.results?.[0]?.[0]?.transcript || "")); }; r.onerror = (e: any) => { setErr(e.error === "not-allowed" ? "Microphone permission was not given. You can type instead." : "Voice input did not work. You can type instead."); setL(false); }; r.onend = () => setL(false);
    rec.current = r; setL(true); try { r.start(); } catch { setL(false); }
  }
  return (<div><div className="flex gap-2">
    <input name="q" value={v} onChange={(e) => setV(e.target.value)} maxLength={200} autoFocus={autoFocus} autoComplete="off" enterKeyHint="search" placeholder="Search India: schemes, colleges, jobs, businesses…" aria-label="Search" className="input text-base" />
    {ok && <button type="button" onClick={() => (listening ? rec.current?.stop() : start())} className={"btn btn-line " + (listening ? "bg-bad-soft" : "")} aria-label={listening ? "Stop listening" : "Search by voice"}>{listening ? "Stop" : "🎤"}</button>}
    <button className="btn btn-primary">Search</button></div>
    {listening && <p className="mt-1 text-sm text-muted">Listening… your words will appear in the box and you can edit them before searching.</p>}
    {err && <p className="mt-1 text-sm text-bad">{err}</p>}</div>);
}
