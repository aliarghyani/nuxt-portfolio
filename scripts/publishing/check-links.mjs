import { readCatalog } from "./catalog.mjs";
import { analyzeBody } from "./validate.mjs";
const urls = new Set();
for (const file of readCatalog().filter((f) => !f.data.draft)) {
  for (const { url } of analyzeBody(file).links)
    if (/^https?:\/\//i.test(url)) urls.add(url);
}
const queue = [...urls];
async function worker() {
  while (queue.length) {
    const url = queue.shift();
    try {
      const response = await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(6000),
        redirect: "manual",
      });
      console.log(response.ok ? "ok" : "review", response.status, url);
    } catch {
      console.log("review", "unreachable", url);
    }
  }
}
await Promise.all(Array.from({ length: 3 }, worker));
