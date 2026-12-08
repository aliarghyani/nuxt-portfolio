# Visual content

Use an optimized local raster illustration and meaningful Markdown alternative text for a static diagram. Include the relationships, conclusion or data in surrounding text. Supply image rights and source files privately. Use PNG for diagrams with text and WebP/AVIF/JPEG for suitable artwork. Inspect at a narrow viewport and in both themes.

The legacy `flow` display is a captioned numbered list with native disclosures. The order defines the next-step relationship. Each title is the control name. Descriptions are present in SSR HTML. Tab moves between summaries and Enter or Space toggles a step. Supply translated labels in reading order.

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

## Contextual publication flow

Place this empty block at the point where readers need the process.

```mdc
::publication-flow
::
```

Use one top-level marker, with no attributes, child content or YAML props. The component reads the current publication’s `flow` frontmatter. A publication with `flow` and no marker keeps the legacy header placement. A publication without `flow` does not display a diagram.

Each contextual step uses the existing `title` and `description`. Optional `inputs` lists two to four localized source labels. Optional `branches` lists two to four entries with `title` and `destination`. Labels and routes through the process stay visible, and the step descriptions are available in native disclosures. The marker contains placement only.
