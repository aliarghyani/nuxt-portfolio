# Visual content

Use an optimized local raster illustration and meaningful Markdown alternative text for a static diagram. Include the relationships, conclusion or data in surrounding text. Supply image rights and source files privately. Use PNG for diagrams with text and WebP/AVIF/JPEG for suitable artwork. Inspect at a narrow viewport and in both themes.

For ordered explanations the page renders the optional `flow` block as a captioned numbered list with native disclosure controls. The order defines the next-step relationship. Each title is the control name. Descriptions are present in SSR HTML. Tab moves between summaries and Enter or Space toggles a step. Progression is manual and has no animation dependency. Supply translated labels in reading order. Branching simulations require a concrete reader need and separate review.

```yaml
flow:
  title: Verification workflow
  steps:
    - title: Define the requirement
      description: Write the expected result and a check the reviewer can repeat.
    - title: Review evidence
      description: Compare observed and expected results and record acceptance or rejection.
```

Use standard Markdown plus the existing callout, blog-callout, alert and pull-quote components. Code examples belong in fenced blocks. The contract accepts text and validated local assets; custom script, raw HTML, embedded SVG and arbitrary components fail validation.

The flow renderer is a conditional, separately loaded Vue component. In the isolated rehearsal export, run `node scripts/publishing/measure-flow.mjs http://127.0.0.1:3146` after building and serving it. The optional second and third arguments select the Nuxt build and Nitro output directories. The test compares the actual successful browser response with the generated asset, reports encoded bytes and a local gzip estimate, and checks that the ordinary control article never requests it.

For sharing use a static 1200×630 image. Keep meaningful text or logos at least 60 px from each edge and verify mobile crops. Use a readable localized typeface with Persian shaping and RTL layout. Name files by slug and purpose, optionally locale, e.g. `/img/blog/project-map-share-fa.png`. A cover illustrates the page; a social override can use a simpler crop. Inspect canonical absolute image, OG and Twitter fields in initial HTML and request the asset. A LinkedIn-rendered preview requires an authorized Post Inspector session.

Use `utm_source=linkedin&utm_medium=social&utm_campaign=engineering_notes&utm_content=<slug>` for authorized distribution. Canonicals exclude campaign parameters. Attribution requires an approved measurement source.
