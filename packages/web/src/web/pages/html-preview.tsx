import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { Code2, Loader2, RotateCcw } from "lucide-react";
import { useHtmlCodes } from "../queries/html-codes";

function readDraft() {
  const key = new URLSearchParams(window.location.search).get("key");
  if (!key) return null;
  const storageKey = `claras-space.html-preview.${key}`;
  try {
    const raw = sessionStorage.getItem(storageKey) ?? localStorage.getItem(storageKey);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (typeof draft.name !== "string" || typeof draft.html !== "string") return null;
    sessionStorage.setItem(storageKey, raw);
    localStorage.removeItem(storageKey);
    return draft as { name: string; html: string };
  } catch {
    return null;
  }
}

export default function HtmlPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const codes = useHtmlCodes();
  const [draft] = useState(readDraft);
  const [revision, setRevision] = useState(0);
  const isDraft = id === "draft";
  const code = isDraft ? draft : codes.data?.find((item) => item.id === Number(id));
  const title = code?.name || "HTML visualization";

  useEffect(() => {
    const previous = document.title;
    document.title = `${title} — HTML Preview`;
    return () => { document.title = previous; };
  }, [title]);

  return (
    <main className="flex h-dvh flex-col bg-white">
      <header className="flex shrink-0 items-center gap-3 border-b border-border bg-background px-4 py-3">
        <Code2 className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold">{title}</h1>
          <p className="text-[0.65rem] text-muted-foreground">{isDraft ? "Unsaved draft" : "Saved HTML"} · Isolated interactive preview</p>
        </div>
        <button disabled={!code} onClick={() => setRevision((v) => v + 1)} className="flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50"><RotateCcw className="size-3.5" /> Restart</button>
      </header>
      {!isDraft && codes.isLoading ? (
        <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading visualization…</div>
      ) : !isDraft && codes.error ? (
        <p role="alert" className="p-8 text-sm text-destructive">{codes.error.message}</p>
      ) : !code ? (
        <p className="p-8 text-sm text-muted-foreground">This HTML code is no longer available. Open a new preview from College → HTML Code.</p>
      ) : (
        <iframe key={revision} title={`${title} visualization`} srcDoc={code.html}
          sandbox="allow-scripts allow-modals" referrerPolicy="no-referrer"
          className="min-h-0 w-full flex-1 border-0 bg-white" />
      )}
    </main>
  );
}