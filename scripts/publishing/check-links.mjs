import { readCatalog } from "./catalog.mjs";
import { unified } from "unified";
import markdown from "remark-parse";
import mdc from "remark-mdc";

const urls = new Set();
const parser=unified().use(markdown).use(mdc);
function collect(node) {
  if(typeof node.url==="string" && /^https?:\/\//i.test(node.url)) urls.add(node.url);
  node.children?.forEach(collect);
}
for(const file of readCatalog().filter(f=>!f.data.draft)) collect(parser.parse(file.body));
const queue=[...urls];
async function worker() {
  while(queue.length) {
    const url=queue.shift();
    try {
      const response=await fetch(url,{method:"HEAD",signal:AbortSignal.timeout(6000),redirect:"manual"});
      console.log(response.ok?"ok":"review",response.status,url);
    } catch {console.log("review","unreachable",url)}
  }
}
await Promise.all(Array.from({length:3},worker));
