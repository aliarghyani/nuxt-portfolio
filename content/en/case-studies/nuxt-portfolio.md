---
title: "From an Online Résumé to a Professional Portfolio"
description: "Building a bilingual website through architectural decisions, performance experiments, and AI-assisted engineering."
date: "2026-12-08"
author: "Ali Arghyani"
translationId: nuxt-portfolio-engineering
project: nuxt-portfolio
topic: frontend-architecture
tags: ["Nuxt", "bilingual publishing", "web performance"]
related: ["/blog/getting-started-with-nuxt-content"]
socialTitle: "What was worth shipping in a bilingual Nuxt portfolio?"
socialDescription: "Two performance experiments, a shared résumé pipeline and a publishing decision you can inspect in the repository."
socialImage: "/img/blog/nuxt-portfolio-share-en.png"
flow:
  title: "From an approved manuscript to a reader’s browser"
  steps:
    - title: "Start with a localized file"
      inputs: ["Persian Markdown", "English Markdown"]
      description: "Its directory sets the language and URL. A shared translation ID connects an English and a Persian version when they tell the same story."
    - title: "Validate and select public records"
      description: "The build checks metadata, media and relationships. It excludes flagged drafts before Nuxt Content assembles its downloadable collection."
    - title: "Public Nuxt Content collection"
      description: "The build includes the accepted Markdown records in the public collection after excluding flagged drafts."
    - title: "Build each view from the fields it needs"
      description: "The detail page reads one body. Listings, feeds and reading links select metadata. A supported project ID connects the study to its project card."
      branches:
        - title: "Metadata projections"
          destination: "Listings, language-specific blog feeds, reading links and project cards"
        - title: "Full publication content"
          destination: "Article and case-study detail pages"
    - title: "Deliver a stable destination"
      description: "Initial HTML carries the text, canonical URL and genuine language alternatives. Published studies enter the sitemap. Blog posts also enter their own language feed."
---

My portfolio grew as my needs changed. I first wanted a place to introduce myself, share my résumé, and show my projects. Over time, I also wanted to write about technical decisions, share what I learned, and document the work behind the projects.

The site became a place to try out architectural ideas, improve performance, build for two languages, check release quality, and use AI in software engineering. This case study follows some of those decisions, including the changes we shipped, the ones we set aside, and the evidence behind each choice.

## How the portfolio took shape

The project started as a public, open-source site. I developed most of it over time, adding capabilities as my professional needs and experience changed.

The résumé, blog, bilingual experience, PDF generation, SEO, performance, and content architecture evolved across several versions. More recently, I have focused on maintainability, engineering quality, evidence-based decisions, and AI-assisted development. The public GitHub repository contains the source, change history, and license.

[Initial tree](https://github.com/aliarghyani/nuxt-portfolio/tree/e1bc3d8adf905dd3eea75d8bee276bc4f6d9f2cd) · [MIT notice](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/LICENSE)

## My Role and Engineering Approach

I set the goals and priorities for the portfolio. I wanted it to grow beyond an online résumé into a place to share experience, technical knowledge, and evidence from my projects that readers could examine.

I used AI for problem analysis, architecture review, implementation, testing, and documentation. I delegated technical decisions on the performance experiments to AI agents so they could use the measured evidence to recommend and carry out changes within the scope I set. I retained editorial approval and final release authorization. Independent review was a separate step for checking quality and the strength of the results.

My own implementation work included extending the résumé and PDF flow to both languages and moving the site to its canonical domain. I also merged the reviewed publishing foundation as the portfolio owner.

[Localized résumé](https://github.com/aliarghyani/nuxt-portfolio/commit/6a15313f7e873cfeadf1dfe7f23f0a11dd238f63) · [Domain change](https://github.com/aliarghyani/nuxt-portfolio/commit/82d57719f85fc8a911489a3adfd6ba23d3524082) · [Review and acceptance record](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/quality/st10b-r1-independent-review.md) · [Publishing foundation merge](https://github.com/aliarghyani/nuxt-portfolio/pull/25)

## One source for the Persian and English résumés

Keeping several languages and formats in sync can mean updating four copies after every change. I wanted to avoid doing that by hand.

Both languages use one source for shared facts such as employment dates. Descriptions are written for their respective audiences. The online résumés use the same data. To make a PDF, the server opens the chosen language’s print view in Chromium, waits for the page and fonts, and produces an A4 document.

This reduces the chance of inconsistencies but adds server-side cost and complexity. The release checks cover the legibility of Persian fonts, the accuracy of the information, and PDF output quality. The online résumés and PDFs carry a `noindex` instruction so the site’s profile remains the intended search destination.

[Persian data](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/app/data/resume.fa.ts) · [PDF renderer](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/server/api/resume/pdf.get.ts)

### Keeping old links working after the domain move

When I moved the site to my own domain, I wanted old links to keep working. The former Vercel host and the `www` subdomain permanently redirect to the apex domain while preserving the path and query. Release checks cover article destinations and query preservation, including repeated parameters and an encoded plus sign.

[Domain checks](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/scripts/check-production.mjs)

## Two experiments, two release decisions

The lead image was a plausible place to improve the mobile blog listing. Raising its priority did exactly what the change requested: the median image request started earlier after the document response. The reader-facing measure was modeled Largest Contentful Paint (LCP), an estimate of when the largest content element in view appears. The experiment used five paired local mobile runs per language, with five baseline and five candidate observations. The ST-04A figures come from the retained experiment report; individual raw observations are unavailable. The font experiment used a separate set of cold loads.

| Experiment and decision | What changed |
| --- | --- |
| **Archive** the lead-image priority change | Request start moved from 206 to 29 ms in English and 162 to 69 ms in Persian. Modeled LCP was essentially flat in English and about 93 ms later in Persian. |
| **Ship** the font-preload removal | Across 48 local cold-load observations (24 matched pairs), three unused Roobert requests totaling 139,237 transferred bytes disappeared per navigation. The active Persian font still loaded. |

Twenty valid hosted mobile observations found zero Roobert requests on the sampled routes. The record lists ten invalid attempts separately. Variation in LCP and blocking time leaves the effect on real visitors’ speed open. The distinction that mattered at review was whether the measurement answered the original question. [Image experiment and production follow-up](https://github.com/aliarghyani/nuxt-portfolio/blob/064c985ceda01a2a0473c5d4165286ae995c8408/docs/phase01-st04c-production-validation.md) · [Font comparison](https://github.com/aliarghyani/nuxt-portfolio/blob/fe784ef5d105ac0f4efc3c95dab96e9b3d73015f/docs/phase01-st04b-font-performance.md)

## Architecture for the blog and case studies

### Why content and code live in one repository

A blog post has a place in a dated feed. A case study needs a stable address that a project card can point to. Both need the same attention to language, references and initial HTML. The released platform gives each kind its own URL namespace and uses one detail renderer. Approved Markdown and local media live alongside the renderer in Git, so a preview or rollback can use one revision. A separate CMS or content repository would be worth reconsidering if another publishing team or application needed an independent release cycle. [Source-of-truth decision](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/architecture/content-source-of-truth.md) · [Rendering architecture](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/architecture/knowledge-publishing.md)

### Managing translations and drafts

The file path identifies the language and slug. A translation ID links genuine equivalents even when the slugs differ. The draft boundary matters because a browser can download the Nuxt Content collection. Removing a link from navigation would leave the underlying record available. The build validates metadata, media and relationships, excludes drafts at ingestion, and private manuscripts stay outside public Git history. The current project registry supports the portfolio, Elara Panel and Artemis Clinics. Connecting a study to one of these cards takes metadata; adding a fourth project identity requires a contract change. [Project identities](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/shared/publishing/projects.mjs)

### Why each page fetches only the data it needs

The size of the first response made the cost of publishing visible. Earlier pages carried body data in places that needed only titles, dates and links. After the queries were narrowed, the controlled local desktop comparison recorded these median **decoded HTML bytes**:

| Page | Before → after (reduction) |
| --- | --- |
| English listing | 216,200 → 64,638 (70.1%) |
| English article | 280,654 → 103,284 (63.2%) |
| Persian article | 323,156 → 101,629 (68.6%) |

Initial decoded JavaScript grew by 3,548 bytes on each route, with one fewer script request. In a separate comparison against the first publishing candidate, the independent-review corrections added 228 JavaScript bytes and one request; article HTML grew by 76 bytes and listing HTML stayed the same. The R1 figures come from the recorded review summary; individual raw observations are unavailable. These are local document and script measurements. Computing transfer savings or a field speedup would require different data. [Original measurements](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/quality/st10b-release-verification.json) · [Independent review](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/quality/st10b-r1-independent-review.md)

A future author can use two Markdown files, their metadata and cleared media to deliver another paired study for a supported project.

::publication-flow
::

## What the evidence supports

The lasting result is a publishing foundation I can use to share engineering experience and future case studies without changing application logic for each piece.

The tests recorded smaller initial documents, the removal of unused font transfers, and working reader journeys on the sampled routes. The effect on real users, professional opportunities, and productivity with AI remains unmeasured.

My next step is to use this foundation to publish from experience and assess how valuable the work is professionally.

[Review and acceptance record](https://github.com/aliarghyani/nuxt-portfolio/blob/3eb81a82b79c09272fef2607833b09557e45142e/docs/quality/st10b-r1-independent-review.md)
