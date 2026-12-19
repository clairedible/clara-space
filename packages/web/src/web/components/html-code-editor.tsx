import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Code2, ExternalLink, Trash2, X } from "lucide-react";
import { openHtmlPreview } from "../lib/html-preview";
import { pastel } from "../lib/palette";
import {
  useCreateHtmlCode,
  useDeleteHtmlCode,
  useUpdateHtmlCode,
  type HtmlCodeRecord,
} from "../queries/html-codes";
import type { Subject } from "../../api/database/schema";

export interface HtmlCodeDraft {
  /** Existing HTML code to edit, or null when writing a new one. */
  code: HtmlCodeRecord | null;
  /** Subject the new HTML code belongs to. */
  subjectId: number | null;
}

interface HtmlCodeEditorProps {
  draft: HtmlCodeDraft | null;
  subjects: Subject[];
  onClose: () => void;
}

import { copyText } from "./bubble-editor";

export function HtmlCodeEditor({ draft, subjects, onClose }: HtmlCodeEditorProps) {
  const create = useCreateHtmlCode();
  const update = useUpdateHtmlCode();
  const remove = useDeleteHtmlCode();

  const code = draft?.code ?? null;
  const htmlRef = useRef<HTMLTextAreaElement | null>(null);

  const [name, setName] = useState("");
  const [html, setHtml] = useState("");
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    setCopied(false);
    setName(draft.code?.name ?? "");
    setSubjectId(draft.code?.subjectId ?? draft.subjectId);
    setHtml(draft.code?.html ?? "");
  }, [draft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (draft) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [draft, onClose]);

  if (!draft) return null;

  const theme = subjects.find(
    (c) => c.id === subjectId,
  );
  const tone = pastel(theme?.color ?? "gray");
  const saving = create.isPending || update.isPending || remove.isPending;

  const submit = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Give this HTML code a name first.");
      return;
    }
    if (!html.trim()) {
      setError("The HTML code is still empty.");
      return;
    }
    // html is sent verbatim — line breaks and emoji stay exactly as typed.
    if (code)
      update.mutate({ id: code.id, name: cleanName, html, subjectId }, { onSuccess: onClose, onError: (err) => setError(err.message) });
    else
      create.mutate(
        { name: cleanName, html, subjectId },
        { onSuccess: onClose, onError: (err) => setError(err.message) },
      );
  };

  const lines = html ? html.split("\n").length : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div role="dialog" aria-modal="true" aria-label={code ? "Edit HTML code" : "New HTML code"} className="w-full max-w-2xl animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <Code2 className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {code ? "Edit HTML code" : "New HTML code"}
          </h2>
          {theme && (
            <span
              className="rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold"
              style={{
                backgroundColor: tone.bg,
                borderColor: tone.border,
                color: tone.ink,
              }}
            >
              {theme.name}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <label htmlFor="html-code-name" className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Name
        </label>
        <input
          id="html-code-name"
          maxLength={200}
          value={name}
          autoFocus={!code}
          placeholder="Name"
          onChange={(e) => setName(e.target.value)}
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:border-primary/60"
        />

        <label htmlFor="html-code-subject" className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">Subject</label>
        <select id="html-code-subject" value={subjectId ?? ""} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : null)} className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm">
          <option value="">No subject</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
        </select>
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            HTML
          </span>
          <span className="text-[0.7rem] text-muted-foreground">
            {lines} line{lines === 1 ? "" : "s"} · saved exactly as typed
          </span>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(html);
              setCopied(ok);
              window.setTimeout(() => setCopied(false), 1400);
            }}
            disabled={!html}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-[0.7rem] font-bold text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-primary" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5" /> Copy
              </>
            )}
          </button>
        </div>
        <textarea
          aria-label="HTML"
          maxLength={2000000}
          ref={htmlRef}
          value={html}
          rows={12}
          spellCheck={false}
          placeholder="Paste your HTML visualization code here…"
          onChange={(e) => setHtml(e.target.value)}
          className="mb-3 w-full resize-y rounded-2xl border border-border bg-white px-3 py-2.5 font-mono text-sm leading-relaxed whitespace-pre-wrap focus:border-primary/60"
        />

        {error && (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          <button type="button" disabled={!html.trim()} onClick={() => {
            if (!openHtmlPreview({ name: name.trim() || "Untitled visualization", html }))
              setError("Unable to open preview. Browser storage may be full or disabled.");
          }} className="flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-bold text-primary disabled:opacity-40">
            <ExternalLink className="size-4" /> Preview
          </button>
          {code &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    remove.mutate({ id: code.id }, { onSuccess: onClose, onError: (err) => setError(err.message) })
                  }
                  className="rounded-xl bg-destructive px-3 py-2 text-sm font-bold text-white"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl px-2.5 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete HTML code"
                className="grid size-9 place-items-center rounded-xl text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-4" />
              </button>
            ))}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            {code ? "Save changes" : "Add HTML code"}
          </button>
        </div>
      </div>
    </div>
  );
}
