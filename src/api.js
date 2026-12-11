const BASE = import.meta.env.VITE_API_URL || "";

export async function listDocs() {
  const r = await fetch(`${BASE}/api/documents`);
  if (!r.ok) throw new Error("Could not load documents.");
  return r.json();
}

export async function uploadDoc(file) {
  const body = new FormData();
  body.append("file", file);
  const r = await fetch(`${BASE}/api/documents`, { method: "POST", body });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || "Upload failed.");
  return data;
}

export async function deleteDoc(id) {
  await fetch(`${BASE}/api/documents/${id}`, { method: "DELETE" });
}

// Streams server-sent events: calls onEvent({type, ...}) for each one.
export async function streamChat({ question, docIds, history }, onEvent) {
  const r = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, doc_ids: docIds.length ? docIds : null, history }),
  });
  if (!r.ok || !r.body) throw new Error("Chat request failed.");
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const parts = buf.split("\n\n");
    buf = parts.pop();
    for (const part of parts) {
      if (part.startsWith("data: ")) onEvent(JSON.parse(part.slice(6)));
    }
  }
}
