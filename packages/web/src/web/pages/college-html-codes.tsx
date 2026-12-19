import { useEffect, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import type { Subject, HtmlCode } from "../../api/database/schema";
import { useSubjects } from "../queries/subjects";
import { useHtmlCodes, useUpdateHtmlCode, useDeleteHtmlCode, useReorderHtmlCodes } from "../queries/html-codes";
import { HtmlCodeGroup } from "../components/html-code-group";
import { HtmlCodeEditor, type HtmlCodeDraft } from "../components/html-code-editor";
import { onFocusGroup } from "../lib/scroll";
import { pastel } from "../lib/palette";

export function CollegeHtmlCodes() {
  const subjectsQuery = useSubjects();
  const codesQuery = useHtmlCodes();
  const update = useUpdateHtmlCode();
  const remove = useDeleteHtmlCode();
  const reorder = useReorderHtmlCodes();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<number | "all" | "none">("all");
  const [draft, setDraft] = useState<HtmlCodeDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const subjects = subjectsQuery.data ?? [];
  const codes = codesQuery.data ?? [];
  useEffect(() => onFocusGroup(() => { setSearch(""); setFilter("all"); }), []);
  const q = search.trim().toLowerCase();
  const visible = codes.filter((code) => `${code.name} ${code.html}`.toLowerCase().includes(q));
  const unassigned = visible.filter((code) => !subjects.some((s) => s.id === code.subjectId));
  const groups: { subject: Subject | null; items: HtmlCode[] }[] = subjects.filter((s) => filter === "all" || filter === s.id)
    .map((subject) => ({ subject, items: visible.filter((code) => code.subjectId === subject.id) }));
  if ((filter === "all" && unassigned.length > 0) || filter === "none") {
    groups.push({ subject: null, items: unassigned });
  }
  const loading = subjectsQuery.isLoading || codesQuery.isLoading;
  const queryError = subjectsQuery.error ?? codesQuery.error;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input aria-label="Search HTML codes" placeholder="Search name or HTML…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-40 bg-transparent text-sm sm:w-56" />
        </div>
        <button onClick={() => setFilter("all")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${filter === "all" ? "border-foreground bg-foreground text-background" : "border-border bg-white text-muted-foreground"}`}>All subjects</button>
        {subjects.map((s) => {
          const tone = pastel(s.color);
          return <button key={s.id} onClick={() => setFilter(filter === s.id ? "all" : s.id)} className="rounded-full border px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: filter === s.id ? tone.solid : tone.bg, borderColor: filter === s.id ? tone.ink : tone.border, color: tone.ink }}>{s.name}</button>;
        })}
        {codes.some((code) => !subjects.some((s) => s.id === code.subjectId)) && <button onClick={() => setFilter("none")} className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold">No subject</button>}
        <button disabled={loading || !!queryError} onClick={() => setDraft({ code: null, subjectId: typeof filter === "number" ? filter : subjects[0]?.id ?? null })} className="ml-auto flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"><Plus className="size-4" /> Add HTML Code</button>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">{codes.length} HTML code{codes.length === 1 ? "" : "s"} saved · Source code is kept exactly as typed.</p>
      {(error || queryError) && <div role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error ?? queryError?.message}</div>}
      {loading ? <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading HTML codes…</div> : !queryError && (
        <div className="grid gap-4">
          {groups.map(({ subject, items }) => <HtmlCodeGroup key={subject?.id ?? "none"} subject={subject} items={items} onReorder={(ids) => { setError(null); reorder.mutate({ ids }, { onError: (err) => setError(err.message) }); }} onOpen={(code) => setDraft({ code, subjectId: code.subjectId })} onNew={() => setDraft({ code: null, subjectId: subject?.id ?? null })} onRename={(patch) => update.mutate(patch, { onError: (err) => setError(err.message) })} onDelete={(id) => remove.mutate({ id }, { onError: (err) => setError(err.message) })} />)}
          {groups.length === 0 && <p className="rounded-3xl border border-dashed border-border bg-white/60 px-5 py-10 text-center text-sm text-muted-foreground">No subjects yet — add a mata kuliah in the Task subtab, or save a code without a subject.</p>}
          {q && groups.every((g) => g.items.length === 0) && <p className="text-center text-sm text-muted-foreground">No HTML codes match your search.</p>}
        </div>
      )}
      <HtmlCodeEditor draft={draft} subjects={subjects} onClose={() => setDraft(null)} />
    </div>
  );
}