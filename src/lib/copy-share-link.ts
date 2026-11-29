export async function copyShareLink(link: Promise<string>) {
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem === "function") {
      // Keep the clipboard write inside the user gesture in Safari.
      const text = link.then((url) => new Blob([url], { type: "text/plain" }));
      void text.catch(() => undefined);
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
    } else {
      await navigator.clipboard.writeText(await link);
    }
    return true;
  } catch {
    return false;
  }
}
