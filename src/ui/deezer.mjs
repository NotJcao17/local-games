import { randomId } from "../engine/common.mjs";

const previews = new Map();

export function browserPreview(trackId, signal) {
  if (!Number.isSafeInteger(trackId) || signal.aborted) return Promise.resolve(null);
  const cached = previews.get(trackId);
  if (cached?.expires > Date.now()) return Promise.resolve(cached.url);

  return new Promise(resolve => {
    const request = randomId();
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Obtener vista previa de Deezer";
    frame.sandbox.add("allow-scripts");
    frame.src = "/preview.html#" + trackId + ":" + request;

    function finish(url) {
      clearTimeout(timer);
      frame.remove();
      window.removeEventListener("message", receive);
      signal.removeEventListener("abort", cancel);
      resolve(url);
    }

    function cancel() { finish(null); }

    function receive(event) {
      if (event.source !== frame.contentWindow || event.origin !== "null" || event.data?.request !== request) return;
      let url;
      try { url = new URL(event.data.url); } catch { return cancel(); }
      if (url.protocol !== "https:" || !/(^|\.)dzcdn\.net$/.test(url.hostname)) return cancel();
      if (previews.size >= 100) previews.delete(previews.keys().next().value);
      previews.set(trackId, { url: url.href, expires: Date.now() + 5 * 60 * 1000 });
      finish(url.href);
    }

    const timer = setTimeout(cancel, 6000);
    signal.addEventListener("abort", cancel, { once: true });
    window.addEventListener("message", receive);
    document.body.append(frame);
  });
}

export function clearBrowserPreview(trackId) {
  previews.delete(trackId);
}
