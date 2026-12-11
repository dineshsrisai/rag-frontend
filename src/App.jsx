import { useEffect, useRef, useState } from "react";
import { deleteDoc, listDocs, streamChat, uploadDoc } from "./api.js";

function Answer({ message }) {
  const [open, setOpen] = useState(null);
  const sources = message.sources || [];
  const parts = message.content.split(/(\[\d+\])/g);

  return (
    <div>
      <p className="font-serif text-[1.075rem] leading-relaxed whitespace-pre-wrap">
        {parts.map((p, i) => {
          const m = p.match(/^\[(\d+)\]$/);
          if (!m) return <span key={i}>{p}</span>;
          const n = Number(m[1]);
          const s = sources.find((x) => x.index === n);
          if (!s) return <span key={i}>{p}</span>;
          return (
            <button
              key={i}
              onClick={() => setOpen(open === n ? null : n)}
              className="mx-0.5 px-1 rounded-sm bg-marker text-ink text-xs font-sans font-medium align-baseline hover:brightness-95"
              title={`${s.filename}, page ${s.page}`}
            >
              p.{s.page}
            </button>
          );
        })}
        {message.streaming && <span className="inline-block w-2 h-4 bg-ink/60 ml-0.5 animate-pulse align-middle" />}
      </p>

      {sources.length > 0 && !message.streaming && (
        <ul className="mt-3 space-y-1.5">
          {sources.map((s) => (
            <li key={s.index} className="text-sm">
              <button
                onClick={() => setOpen(open === s.index ? null : s.index)}
                className="text-left text-ink/70 hover:text-ink"
              >
                <span className="font-medium">[{s.index}]</span> {s.filename}, page {s.page}
              </button>
              {open === s.index && (
                <blockquote className="mt-1 border-l-4 border-marker pl-3 py-1 text-ink/80 font-serif">
                  {s.text}
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function App() {
  const [docs, setDocs] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const refresh = () => listDocs().then(setDocs).catch((e) => setError(e.message));
  useEffect(() => { refresh(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function onUpload(e) {
    const files = [...e.target.files];
    e.target.value = "";
    setError("");
    setUploading(true);
    for (const f of files) {
      try { await uploadDoc(f); } catch (err) { setError(`${f.name}: ${err.message}`); }
    }
    setUploading(false);
    refresh();
  }

  async function remove(id) {
    await deleteDoc(id);
    setSelected((s) => { const n = new Set(s); n.delete(id); return n; });
    refresh();
  }

  function toggle(id) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  async function send(e) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setInput("");
    setError("");
    const history = messages.map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "", sources: [], streaming: true }]);
    setBusy(true);

    const patch = (fn) => setMessages((m) => { const c = [...m]; c[c.length - 1] = fn(c[c.length - 1]); return c; });
    try {
      await streamChat({ question, docIds: [...selected], history }, (ev) => {
        if (ev.type === "sources") patch((a) => ({ ...a, sources: ev.sources }));
        if (ev.type === "token") patch((a) => ({ ...a, content: a.content + ev.text }));
        if (ev.type === "error") setError(ev.message);
      });
    } catch (err) {
      setError(err.message);
    } finally {
      patch((a) => ({ ...a, streaming: false }));
      setBusy(false);
    }
  }

  return (
    <div className="h-screen flex flex-col md:flex-row">
      <aside className="md:w-72 shrink-0 bg-white border-b md:border-b-0 md:border-r border-rule p-4 flex flex-col gap-4 md:overflow-y-auto">
        <h1 className="text-lg font-semibold leading-tight">Chat with your documents</h1>

        <label className={`block text-center text-sm font-medium rounded-md py-2.5 cursor-pointer bg-navy text-white hover:bg-navy/90 ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
          {uploading ? "Reading PDFs…" : "Upload PDFs"}
          <input type="file" accept="application/pdf" multiple hidden onChange={onUpload} />
        </label>

        <div>
          <p className="text-sm text-ink/60 mb-2">
            {docs.length === 0 ? "No documents yet. Upload a PDF to start." : selected.size ? `Asking ${selected.size} selected` : "Asking all documents"}
          </p>
          <ul className="space-y-1">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-sm group">
                <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} aria-label={`Only ask ${d.filename}`} />
                <span className="flex-1 truncate" title={d.filename}>{d.filename}</span>
                <span className="text-ink/50 text-xs">{d.pages}p</span>
                <button onClick={() => remove(d.id)} className="text-ink/40 hover:text-red-600 text-xs" aria-label={`Delete ${d.filename}`}>Delete</button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-4 md:px-10 py-6">
          <div className="max-w-2xl mx-auto space-y-6">
            {messages.length === 0 && (
              <p className="font-serif text-xl text-ink/70 pt-10">
                Ask a question about your PDFs. Every answer shows the page it came from.
              </p>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="ml-auto max-w-[85%] w-fit bg-navy text-white rounded-lg px-4 py-2.5">{m.content}</div>
              ) : (
                <Answer key={i} message={m} />
              )
            )}
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-rule bg-white px-4 md:px-10 py-3">
          <div className="max-w-2xl mx-auto">
            {error && <p role="alert" className="text-sm text-red-700 mb-2">{error}</p>}
            <form onSubmit={send} className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your documents"
                className="flex-1 rounded-md border border-rule px-3 py-2.5 bg-desk/50"
              />
              <button disabled={busy || !input.trim()} className="rounded-md bg-ink text-white px-5 text-sm font-medium disabled:opacity-40">
                {busy ? "Answering…" : "Ask"}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
