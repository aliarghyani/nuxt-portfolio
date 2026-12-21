# Nuxt Portfolio engineering

## Project conventions

- Use the Node and pnpm versions pinned in `package.json` and install with `pnpm install --frozen-lockfile`. Use the resolved versions in `pnpm-lock.yaml` for API compatibility.
- Keep Vue application code in `app/`, Nitro routes in `server/`, shared contracts in `shared/`, and UI strings in `i18n/locales/`. Reuse the Nuxt UI tokens in `app/app.config.ts` and the existing CSS and accessible interaction patterns.
- Preserve SSR and publication prerendering. Keep initial content and metadata available in HTML and isolate browser-only behavior at the component boundary. Keep the existing payload and cache rules together when inspecting hydration or navigation between deployments.
- Use `pnpm build` for the full Nitro runtime, including résumé PDF and GitHub activity. Use `pnpm generate` for content-only static output.
- Keep EN at unprefixed routes and FA under `/fa`. Preserve server-rendered and client-updated `lang` and `dir`, locale-specific canonical and reciprocal alternate URLs, JSON-LD, sitemap, RSS, and résumé noindex behavior.

## Publishing and verification

- Follow [content/AGENTS.md](content/AGENTS.md), the [publishing contract](docs/publishing/content-publishing-contract.md), and the [release checklist](docs/publishing/release-checklist.md). Use `translationId` for approved pairs, keep drafts excluded, and keep private materials outside the repository and app. Public branches and release actions require the applicable owner clearance.
- Follow [Local and Cloud verification](docs/deployment-guide.md#local-and-cloud-verification). Use `pnpm check:content` and `pnpm test:publishing` for publishing rules. For release candidates, run typecheck and verify the same Nitro build throughout the browser and release checks. Keep build artifacts separate from an active dev session.
- Verify affected public routes in both locales when changing shared behavior. Include cold HTML and client navigation for rendering or metadata changes, and keyboard, narrow viewport, and theme checks for affected interaction.
- Treat `.kiro/specs/` as historical design records. The tracked publishing contract, release checklist, and current source define the workflow.
