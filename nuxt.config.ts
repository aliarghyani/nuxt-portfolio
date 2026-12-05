// https://nuxt.com/docs/api/configuration/nuxt-config
import { SITE_URL } from "./shared/utils/site";
import { watch } from "node:fs";
import { resolve } from "node:path";

import { inspectPublications } from "./scripts/publishing/publication-input.mjs";
import { readDocument } from "./scripts/publishing/catalog.mjs";
import { analyzeBody } from "./scripts/publishing/validate.mjs";
import { publicationSchema } from "./shared/publishing/model.mjs";
import { readingMinutes } from "./shared/utils/blog";
const { files, issues } = inspectPublications();
const errors = issues.filter((issue) => issue.level === "error");
if (errors.length)
  throw Error(
    errors.map((i) => i.path + ": " + i.code + " " + i.detail).join("\n"),
  );
const publications = files.filter((file) => file.data.draft !== true);
const translations: Record<string, string> = {};
const studies: Record<string, string> = {};
for (const item of publications) {
  if (item.data.translationId) {
    const other = publications.find(
      (f) =>
        f.locale !== item.locale &&
        f.kind === item.kind &&
        f.data.translationId === item.data.translationId,
    );
    if (other) translations[item.route] = other.route;
  }
  if (item.kind === "case-studies" && item.data.project)
    studies[item.locale + "/" + item.data.project] = item.route;
}
const isGenerate = process.env.npm_lifecycle_event === "generate";

const prerenderIgnore = ["/_vercel/image"];
// When generating a static site, we must not ignore internal endpoints/assets that the client fetches at runtime.
if (!isGenerate)
  prerenderIgnore.push("/_ipx", "/_nuxt", "/_i18n", "/__nuxt_content");

export default defineNuxtConfig({
  srcDir: "app",
  appConfig: { publicationTranslations: translations, projectStudies: studies },
  hooks: {
    "content:file:beforeParse"({ file, collection }) {
      if (collection.name !== "blog") return;
      const doc = readDocument(file.body);
      if (doc.data.draft === true) {
        // A live edit can reach the watcher before Nuxt restarts and rebuilds source exclusions.
        file.body = "---\ndraft: true\n---\n";
        return;
      }
      publicationSchema.parse(doc.data);
      const { issues } = analyzeBody({ ...doc, path: file.path });
      if (issues.length)
        throw Error(
          file.path + ": " + issues.map((issue) => issue.code).join(", "),
        );
    },
    "content:file:afterParse"({ content, collection }) {
      if (collection.name === "blog")
        content.readingMinutes = readingMinutes(content.body);
    },
  },
  // Allow validation builds to run without touching an active dev server’s artifacts.
  buildDir: process.env.NUXT_BUILD_DIR || ".nuxt",

  // Enable View Transitions API for smooth page transitions
  experimental: {
    viewTransition: true,
    // Keep prerendered async data in the HTML so a stale CDN payload cannot overwrite fresh SSR content.
    payloadExtraction: false,
  },

  // Configure page and layout transitions
  app: {
    baseURL: "/",
    buildAssetsDir: "/_nuxt/",
    cdnURL: "/",
    pageTransition: {
      name: "page",
      mode: "out-in",
    },
    layoutTransition: {
      name: "layout",
      mode: "out-in",
    },
  },

  modules: [
    function watchEditorialSources(_options, nuxt) {
      if (!nuxt.options.dev) return;
      // Nuxt Content adds content/** to the builder's ignore list. Rebuild the
      // collection exclusions and the translation index in the same restart.
      let timer: ReturnType<typeof setTimeout>;
      const watcher = watch(
        resolve(nuxt.options.rootDir, "content"),
        { recursive: true },
        () => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            void nuxt.callHook("restart", { hard: true });
          }, 150);
        },
      );
      nuxt.hook("close", () => {
        clearTimeout(timer);
        watcher.close();
      });
    },
    "@nuxt/content",
    "@nuxt/fonts",
    "@nuxt/ui",
    "@nuxtjs/i18n",
    "@nuxtjs/color-mode",
    "@nuxt/image",
    "@nuxtjs/sitemap",
  ],
  css: ["~/assets/css/main.css"],
  postcss: {
    plugins: {
      "@csstools/postcss-oklab-function": { preserve: false },
      "@csstools/postcss-relative-color-syntax": { preserve: false },
      "@csstools/postcss-color-mix-function": { preserve: false },
      "postcss-preset-env": {
        stage: 0,
        features: {
          "nesting-rules": true,
        },
      },
      autoprefixer: {},
    },
  },
  vite: {
    css: {
      lightningcss: {
        targets: {
          safari: 15,
        },
      },
    },
  },

  devServer: {
    host: "0.0.0.0",
    port: 5000,
  },
  fonts: {
    providers: { fontshare: false },
    defaults: {
      preload: true,
      weights: [300, 400, 500, 600, 700, 800],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: {
        "sans-serif": ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        serif: ["Georgia", "Times New Roman", "serif"],
      },
    },
    families: [
      { name: "Geist", provider: "google", weights: [400, 500, 600, 700] },
      { name: "Space Grotesk", provider: "google", weights: [500, 600, 700] },
      { name: "DM Sans", provider: "google", weights: [400, 500, 600, 700] },
    ],
  },

  runtimeConfig: {
    githubToken: "",
    public: {
      loadPlausible: "", // overrided by env,
      siteName: "AliArghyani",
    },
  },

  // Site configuration for sitemap
  site: {
    url: SITE_URL,
  } as any,

  // Sitemap configuration
  sitemap: {
    // This portfolio is small enough for one sitemap. A single file also avoids
    // generating a locale sitemap index solely because i18n is enabled.
    sitemaps: false,
    // Use the alternates from prerendered HTML, including localized article slugs.
    autoI18n: false,
    gzip: true,
    defaults: {
      changefreq: "monthly",
      priority: 0.8,
    },
  } as any,

  image: {
    quality: 80,
    domains: [],
    screens: {
      xs: 320,
      sm: 640,
      md: 768,
      lg: 1024,
      xl: 1280,
      "2xl": 1536,
    },
    formats: ["webp", "jpg"],
  },
  typescript: {
    shim: false,
    tsConfig: {
      compilerOptions: {
        // https://nuxt.com/blog/v3-5#bundler-module-resolution
        moduleResolution: "bundler",
        paths: {
          "@": ["./app"],
          "@/*": ["./app/*"],
        },
      },
    },
  },

  colorMode: {
    classSuffix: "",
    preference: "dark",
    fallback: "dark",
    storageKey: "nuxt-color-mode",
  },

  // Nuxt Content configuration
  content: {
    // Validate a fresh collection and translation map together after content edits.
    watch: { enabled: false },
    build: {
      markdown: {
        highlight: {
          // Shiki token colors need to work on the code panel's own background.
          theme: {
            light: "github-light-high-contrast",
            dark: "github-dark-high-contrast",
          },
        },
      },
    },
    markdown: {
      mdc: true,
      toc: {
        depth: 3,
        searchDepth: 3,
      },
    },
    documentDriven: false,
    respectPathCase: true,
  } as any,

  i18n: {
    defaultLocale: "en",
    strategy: "prefix_except_default",
    locales: [
      {
        code: "en",
        language: "en-US",
        name: "English",
        dir: "ltr",
        file: "en.json",
      },
      {
        code: "fa",
        language: "fa-IR",
        name: "فارسی",
        dir: "rtl",
        file: "fa.json",
      },
    ],
    langDir: "../i18n/locales",
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "i18n_redirected",
      alwaysRedirect: false,
      redirectOn: "root",
    },
    // Keep runtime vue-i18n options (legacy, warnings)
    vueI18n: "~/i18n.config.ts",
  },

  // Prerender blog routes
  nitro: {
    prerender: {
      crawlLinks: true,
      routes: [
        ...publications.map((file) => file.route),
        "/",
        "/blog",
        "/fa/blog",
        "/blog/rss.xml",
        "/fa/blog/rss.xml",
      ],
      failOnError: false,
      // Avoid crawling internal endpoints during SSR builds (speeds up builds significantly)
      ignore: prerenderIgnore,
    },
    devProxy: {
      host: "0.0.0.0",
    },
  },

  // Route rules for caching and optimization
  routeRules: {
    "/resume": { sitemap: false },
    "/fa/resume": { sitemap: false },
    "/api/resume/pdf": { headers: { "x-robots-tag": "noindex" } },

    // IMPORTANT:
    // Do NOT cache HTML pages for blog routes on Vercel/CDNs.
    // Caching `/blog` or `/blog/<slug>` can serve stale HTML that references old `/_nuxt/*.js` chunks,
    // causing client-side navigation to intermittently 404 until a refresh loads the new HTML.
    "/blog": { headers: { "cache-control": "no-store" } },
    "/fa/blog": { headers: { "cache-control": "no-store" } },
    "/case-studies/**": { headers: { "cache-control": "no-store" } },
    "/fa/case-studies/**": { headers: { "cache-control": "no-store" } },
    "/blog/**": { headers: { "cache-control": "no-store" } },
    "/fa/blog/**": { headers: { "cache-control": "no-store" } },

    // RSS output is regenerated with each deployment and can be cached briefly.
    "/blog/rss.xml": { swr: 3600 },
    "/fa/blog/rss.xml": { swr: 3600 },
  },

  devtools: { enabled: false },
  compatibilityDate: "2024-07-10",

  components: {
    dirs: [
      {
        path: "~/components",
        pathPrefix: false,
      },
    ],
  },
});
