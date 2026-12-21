---
name: nuxt-ui
description: Use Nuxt UI v4.11.1 components and theming in the bilingual Nuxt Portfolio. Apply when choosing or editing components, semantic tokens, navigation, overlays, forms, or public page layouts.
---

# Nuxt UI

Nuxt UI v4 builds on [Reka UI](https://reka-ui.com/), [Tailwind CSS](https://tailwindcss.com/), and [Tailwind Variants](https://www.tailwind-variants.org/). This repository already has Nuxt UI configured. Follow [the repository instructions](../../../AGENTS.md) and see [upstream provenance](UPSTREAM.md).

## Component API and theme

- Keep the existing `UApp` wrapper and reuse the semantic tokens in `app/app.config.ts` and `app/assets/css/main.css`. Use the generated `.nuxt/ui/<component>.ts` theme when available to confirm slot names, variants, and defaults.
- Use the available Nuxt UI MCP component tools for documentation. Confirm props, slots, events, and examples against the installed package or [source at v4.11.1](https://github.com/nuxt/ui/tree/7224333b0d311ed0b5e94f71c260721ca813255b/src/runtime/components) when the live docs have moved ahead. Use MCP only when already available.
- Use the existing icon collections and the `i-{collection}-{name}` format. Preserve the portfolio's SSR and component boundaries, accessible names and focus behavior, EN/FA direction, and both themes. Treat upstream package installation and project scaffolding commands as examples only. Repository instructions govern project configuration and dependencies.

## References

Load the references relevant to the change before editing.

| Task                                         | References                                                                                                       |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Choose a component or check a component name | [Component selection](references/guidelines/component-selection.md), [component index](references/components.md) |
| Customize themes, variants, or slots         | [Design system](references/guidelines/design-system.md), [conventions](references/guidelines/conventions.md)     |
| Build or edit a form                         | [Forms](references/guidelines/forms.md), [conventions](references/guidelines/conventions.md)                     |
| Compose public pages or site navigation      | [Landing layouts](references/layouts/landing.md), [navigation](references/recipes/navigation.md)                 |
| Edit a modal, slideover, or drawer           | [Overlays](references/recipes/overlays.md), [component selection](references/guidelines/component-selection.md)  |
