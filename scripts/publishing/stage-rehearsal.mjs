// Run from a disposable exported copy. This command never targets a Git checkout.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, isAbsolute, basename } from "node:path";
import { tmpdir } from "node:os";
import { stringify } from "yaml";
import { readCatalog, readDocument } from "./catalog.mjs";
import { validateCatalog } from "./validate.mjs";
const root=realpathSync(".");
const within=relative(realpathSync(tmpdir()),root);
assert.ok(within && !within.startsWith("..") && !isAbsolute(within) && basename(root).startsWith("st10b-rehearsal-") && !existsSync(".git") && !process.env.VERCEL && !process.env.CI,"Use a fresh st10b-rehearsal-* export under your OS temporary directory");
const handoff=JSON.parse(readFileSync(new URL("./rehearsal-handoff.json",import.meta.url)));
assert.equal(handoff.approval,"local-rehearsal-only");
for(const {path,metadata,body} of handoff.documents) {
  assert.match(path,/^(en|fa)\/(blog|case-studies)\/[a-z0-9-]+\.md$/);
  const target=resolve("content",path);
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,"---\n"+stringify(metadata)+"---\n\n"+body+"\n",{flag:"wx"});
}
const prior=join("content","en","blog","nuxt-ui-components.md");
const original=readDocument(readFileSync(prior,"utf8"));
writeFileSync(prior,"---\n"+stringify({...original.data,updatedAt:handoff.updateDate})+"---\n"+original.body+"\n\n## Rehearsal correction\n\nThe local example now describes keyboard verification.\n");
const inventory=JSON.parse(readFileSync("docs/content/st06-content-inventory.json"));
const issues=validateCatalog(readCatalog(),{rehearsal:true,legacyImages:inventory.articles.filter(a=>a.coverImage).map(a=>a.source.replace(/^content\//,""))});
assert.deepEqual(issues.filter(i=>i.level==="error"),[]);
console.log("Validated temporary publication candidate",handoff.documents.length,"synthetic files plus one existing article update. Original route and date",prior,original.data.date);
