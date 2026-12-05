# Publishing contract v1

Start with the [handoff sheet](article-handoff-template.md). The editor and owner settle facts, rights, attribution, disclosure and public-branch clearance. Use the [article](article-template.md), [case study](case-study-template.md) or [update template](content-update-template.md) to prepare the candidate.

The filename determines route identity. Each locale has its own slug. `content/en/blog/x.md` serves `/blog/x`; `content/fa/case-studies/y.md` serves `/fa/case-studies/y`. Use lowercase ASCII letters, digits and internal hyphens. The collection derives kind and language from the directory. Keep public assets under `public/img/`.

| Field | Rules |
| --- | --- |
| title, description, date, tags | Required nonempty strings, valid ISO calendar day, nonempty array of tag names. Use quoted dates. Provide an approved byline for new work. |
| updatedAt, author | Genuine substantive update on or after publication; approved public credit. Existing single-author site fallback applies to historical entries. |
| translationId | Shared stable slug across precisely two published semantic equivalents of the same kind. Omit for standalone work and planned translations. |
| topic | One of `ai-assisted-engineering`, `frontend-architecture`, `business-digitization`, `knowledge-systems`. Respectively AI-Assisted Software Engineering, Frontend & Software Architecture, Business Digitization & Product Thinking, Knowledge Systems. Historical tags continue to work. |
| image, imageAlt | Optional local cover. New covers require text describing the image's purpose in the article language. Historical cover warnings require editorial review. |
| socialTitle, socialDescription, socialImage | Optional approved overrides. Social image falls back to cover then site PNG. Missing local assets block the build. |
| related, project | Explicit same-language public article or study paths in display order. Supported project ID is `nuxt-portfolio`. One primary study per project and locale. Put additional public GitHub/evidence references in the body. |
| disclosure | Approved visible disclosure when a product, financial relationship or collaboration bears on the work. |
| flow | Optional ordered educational steps. See [visual guide](visual-content-guide.md). |
| draft | Historical/synthetic nonconfidential drafts only. True excludes the whole file from the collection. Cold restart after changing files, publication state or relationships. |

The executable schema is [publicationFields](../../shared/publishing/model.mjs). Editor notes, rights receipts, private sources, commercial details, approvals and correspondence stay in private storage. Unknown frontmatter fails validation.

**Reusable Codex instruction**

> Process the attached approved v1 publishing handoff using content/README.md. Prepare the localized Markdown and cleared assets on a content branch, run the relevant checks, inspect the candidate and report evidence and missing approvals. Keep the release decision with the owner.
