import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, MessageSquareText, Trash2, X } from "lucide-react";
import { pastel } from "../lib/palette";
import {
  useCreateBubble,
  useDeleteBubble,
  useUpdateBubble,
  type BubbleRecord,
} from "../queries/bubbles";
import type { Category } from "../../api/database/schema";

export interface BubbleDraft {
  /** Existing template to edit, or null when writing a new one. */
  bubble: BubbleRecord | null;
  /** Theme the new template belongs to. */
  categoryId: number | null;
}

interface BubbleEditorProps {
  draft: BubbleDraft | null;
  categories: Category[];
  onClose: () => void;
}

/** Copy text to the clipboard, keeping every line break intact. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  }
}

export function BubbleEditor({ draft, categories, onClose }: BubbleEditorProps) {
  const create = useCreateBubble();
  const update = useUpdateBubble();
  const remove = useDeleteBubble();

  const bubble = draft?.bubble ?? null;
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setError(null);
    setConfirmDelete(false);
    setCopied(false);
    setName(draft.bubble?.name ?? "");
    setBody(draft.bubble?.body ?? "");
  }, [draft]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (draft) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [draft, onClose]);

  if (!draft) return null;

  const theme = categories.find(
    (c) => c.id === (bubble?.categoryId ?? draft.categoryId),
  );
  const tone = pastel(theme?.color ?? "gray");
  const saving = create.isPending || update.isPending;

  const submit = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Give this template a name first.");
      return;
    }
    if (!body.trim()) {
      setError("The chat template is still empty.");
      return;
    }
    // body is sent verbatim — line breaks and emoji stay exactly as typed.
    if (bubble)
      update.mutate({ id: bubble.id, name: cleanName, body }, { onSuccess: onClose });
    else
      create.mutate(
        { name: cleanName, body, categoryId: draft.categoryId },
        { onSuccess: onClose },
      );
  };

  const lines = body ? body.split("\n").length : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-foreground/25 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="w-full max-w-2xl animate-pop-in rounded-3xl border border-border bg-card p-5 card-soft">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquareText className="size-5 text-primary" />
          <h2 className="font-display text-xl font-extrabold">
            {bubble ? "Edit bubble chat" : "New bubble chat"}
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

        <label className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase">
          Name
        </label>
        <input
          value={name}
          autoFocus={!bubble}
          placeholder="Name"
          onChange={(e) => setName(e.target.value)}
          className="mb-3 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:border-primary/60"
        />

        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-xs font-bold text-muted-foreground uppercase">
            Chat template
          </span>
          <span className="text-[0.7rem] text-muted-foreground">
            {lines} line{lines === 1 ? "" : "s"} · saved exactly as typed
          </span>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(body);
              setCopied(ok);
              window.setTimeout(() => setCopied(false), 1400);
            }}
            disabled={!body}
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
          ref={bodyRef}
          value={body}
          rows={12}
          spellCheck={false}
          placeholder="Paste or type the broadcast message here…"
          onChange={(e) => setBody(e.target.value)}
          className="mb-3 w-full resize-y rounded-2xl border border-border bg-white px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap focus:border-primary/60"
        />

        {error && (
          <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          {bubble &&
            (confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    remove.mutate({ id: bubble.id }, { onSuccess: onClose })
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
                title="Delete template"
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
            {bubble ? "Save changes" : "Add template"}
          </button>
        </div>
      </div>
    </div>
  );
}
