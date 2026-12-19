/** Open a managed viewer page, never the raw HTML as a same-origin document. */
export function openHtmlPreview(input: { id: number } | { name: string; html: string }) {
  let path: string;
  if ("id" in input) {
    path = `/html-preview/${input.id}`;
  } else {
    const key = crypto.randomUUID();
    try {
      localStorage.setItem(`claras-space.html-preview.${key}`, JSON.stringify(input));
    } catch {
      return false;
    }
    path = `/html-preview/draft?key=${encodeURIComponent(key)}`;
  }
  // Native _blank navigation works from the embedded app preview too.
  const link = document.createElement("a");
  link.href = path;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}