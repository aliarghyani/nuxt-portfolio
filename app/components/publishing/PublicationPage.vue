<script setup lang="ts">
import { publicationFlowMarker } from "~~/shared/publishing/flow.mjs";
import { projectAnchor } from "~~/shared/publishing/projects.mjs";
const props = defineProps<{ section: "blog" | "case-studies" }>();
const { publicationTranslations } = useAppConfig();
const { open: openContact } = useProjectContact();

const { locale, t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();

const slugParts = computed(() => {
  const raw = route.params.slug;
  const parts = Array.isArray(raw) ? raw : [raw];
  return parts.filter(
    (p): p is string => typeof p === "string" && p.length > 0,
  );
});

// Fetch current post
const { data: post, error: postError } = await useAsyncData(
  () =>
    `publication-${props.section}-${locale.value}-${slugParts.value.join("/")}`,
  async () => {
    const result = await queryCollection("blog")
      .where(
        "path",
        "=",
        `/${locale.value}/${props.section}/${slugParts.value.join("/")}`,
      )
      .first();
    return result?.draft ? null : result;
  },
  {
    watch: [locale, slugParts],
    server: true,
  },
);

if (!post.value || postError.value) {
  throw createError({
    statusCode: 404,
    message: "Blog post not found",
    fatal: true,
  });
}

// Fetch all posts for prev/next navigation
const { data: allPosts } = await useAsyncData(
  () => `blog-posts-nav-${locale.value}`,
  () =>
    queryCollection("blog")
      .where("path", "LIKE", "/" + locale.value + "/%")
      .select(
        "path",
        "title",
        "translationId",
        "topic",
        "tags",
        "date",
        "draft",
      )
      .order("date", "DESC")
      .all()
      .then((items) => items.filter((item) => item.draft !== true)),
  {
    watch: [locale],
    server: true,
  },
);

const sectionPosts = computed(
  () =>
    allPosts.value?.filter((p) =>
      p.path.startsWith("/" + locale.value + "/" + props.section + "/"),
    ) ?? [],
);
const relatedPosts = computed(() => {
  const item = post.value;
  if (!item) return [];
  const explicit = item.related ?? [];
  return (allPosts.value ?? [])
    .filter((p) => p.path !== item.path)
    .map((p) => {
      const index = explicit.indexOf(getPublicBlogPath(p.path));
      const overlap = p.tags.filter((tag) => item.tags.includes(tag)).length;
      return {
        p,
        score:
          index >= 0
            ? 10000 - index
            : overlap + (item.topic && item.topic === p.topic ? 10 : 0),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.path.localeCompare(b.p.path))
    .slice(0, 3)
    .map((x) => x.p);
});
// Calculate adjacent posts
const currentIndex = computed(() => {
  if (!allPosts.value || !post.value) return -1;
  return sectionPosts.value.findIndex((p: any) => p.path === post.value!.path);
});

const prevPost = computed(() => {
  if (currentIndex.value === -1 || !allPosts.value) return null;
  return sectionPosts.value[currentIndex.value + 1] || null;
});

const nextPost = computed(() => {
  if (currentIndex.value === -1 || !allPosts.value) return null;
  return sectionPosts.value[currentIndex.value - 1] || null;
});

const { absoluteUrl, languageLinks, personId } = usePortfolioSeo();
const getPublicBlogPath = (path?: string) =>
  path?.replace(/^\/en(?=\/)/, "") || "";
const canonicalUrl = computed(() =>
  absoluteUrl(getPublicBlogPath(post.value?.path)),
);
const socialImage = computed(() =>
  absoluteUrl(
    post.value?.socialImage || post.value?.image || "/img/portfolio-og.png",
  ),
);
const socialTitle = computed(
  () => post.value?.socialTitle?.trim() || post.value?.title,
);
const authorName = computed(() => post.value?.author ?? "");
const authorId = computed(() =>
  ["Ali Arghyani", "علی ارغیانی"].includes(authorName.value)
    ? personId
    : undefined,
);

const alternatePaths = computed(() => {
  const self = getPublicBlogPath(post.value?.path);
  const other = (publicationTranslations as Record<string, string>)[self];
  return {
    [locale.value]: self,
    ...(other ? { [locale.value === "en" ? "fa" : "en"]: other } : {}),
  };
});
const sectionTitle = computed(() =>
  props.section === "blog" ? t("blog.title") : t("publishing.caseStudy"),
);
useSeoMeta({
  title: () => `${post.value?.title} | ${sectionTitle.value}`,
  description: () => post.value?.description,
  ogTitle: () => socialTitle.value,
  ogDescription: () => post.value?.socialDescription || post.value?.description,
  ogImage: () => socialImage.value,
  ogType: "article",
  ogUrl: () => canonicalUrl.value,
  ogLocale: () => (locale.value === "fa" ? "fa_IR" : "en_US"),
  twitterCard: "summary_large_image",
  twitterTitle: () => socialTitle.value,
  twitterDescription: () =>
    post.value?.socialDescription || post.value?.description,
  twitterImage: () => socialImage.value,
  articlePublishedTime: () => post.value?.date,
  articleModifiedTime: () => post.value?.updatedAt || post.value?.date,
  articleAuthor: () => (authorId.value ? [authorId.value] : undefined),
  articleTag: () => post.value?.tags,
});
useHead(() => ({
  link: [
    {
      rel: "alternate",
      type: "application/rss+xml",
      title: t("blog.title"),
      href: absoluteUrl(localePath("/blog") + "/rss.xml"),
    },
    { rel: "canonical", href: canonicalUrl.value },
    ...languageLinks(alternatePaths.value),
  ],
  script: [
    {
      type: "application/ld+json",
      textContent: JSON.stringify({
        "@context": "https://schema.org",
        "@type": props.section === "blog" ? "BlogPosting" : "Article",
        "@id": `${canonicalUrl.value}#article`,
        url: canonicalUrl.value,
        mainEntityOfPage: canonicalUrl.value,
        inLanguage: locale.value === "fa" ? "fa-IR" : "en-US",
        headline: post.value?.title,
        description: post.value?.description,
        image: socialImage.value,
        datePublished: post.value?.date,
        dateModified: post.value?.updatedAt || post.value?.date,
        author: {
          "@type": "Person",
          "@id": authorId.value,
          name: authorName.value,
        },
        publisher: { "@type": "Person", "@id": personId, name: "Ali Arghyani" },
      }).replace(/</g, "\\u003c"),
    },
  ],
}));
// Frontmatter supplies the page H1; remove its repeated Markdown title without editing authored files.
const articleBody = computed(() => {
  const body = post.value?.body;
  if (!body) return body;
  const textOf = (node: unknown): string => {
    if (typeof node === "string") return node;
    return Array.isArray(node) ? node.slice(2).map(textOf).join("") : "";
  };
  return {
    ...body,
    value: body.value.flatMap((node: any) => {
      if (!Array.isArray(node) || node[0] !== "h1") return [node];
      return textOf(node).trim() === post.value?.title?.trim()
        ? []
        : [["h2", ...node.slice(1)]];
    }),
  };
});
const hasContextualFlow = computed(() =>
  articleBody.value?.value.some(
    (node: unknown) => Array.isArray(node) && node[0] === publicationFlowMarker,
  ),
);
const FlowDiagramView = defineAsyncComponent(
  () => import("./PublicationFlow.vue"),
);
const bodyComponents = {
  [publicationFlowMarker]: defineComponent({
    setup() {
      return () =>
        post.value?.flow
          ? h(FlowDiagramView, { flow: post.value.flow, contextual: true })
          : null;
    },
  }),
};
</script>

<template>
  <UContainer>
    <div v-if="post" class="pt-24 pb-12">
      <!-- Breadcrumb Navigation -->
      <UBreadcrumb
        :items="[
          { label: t('nav.home'), to: localePath('/') },
          ...(section === 'blog'
            ? [{ label: t('blog.title'), to: localePath('/blog') }]
            : []),
          { label: (post as any).title },
        ]"
        class="mb-6"
      />

      <!-- Back to Blog Link -->
      <NuxtLink
        :to="
          section === 'blog'
            ? localePath('/blog')
            : localePath('/') + '#projects'
        "
        class="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors mb-8"
      >
        <UIcon name="i-heroicons-arrow-left" class="w-4 h-4" />
        {{ section === "blog" ? t("blog.backToBlog") : t("sections.projects") }}
      </NuxtLink>

      <!-- Mobile TOC -->
      <div v-if="(post as any).body?.toc?.links?.length" class="lg:hidden mb-8">
        <BlogTableOfContents :toc="(post as any).body.toc" :mobile="true" />
      </div>

      <!-- Main Content Layout -->
      <div class="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-8 lg:gap-12">
        <!-- Main Content -->
        <div class="min-w-0 overflow-x-hidden">
          <!-- Blog Post Metadata -->
          <BlogPost :post="post" />
          <p v-if="post.disclosure" class="mb-4">
            <strong>{{ t("publishing.disclosure") }}</strong>
            {{ post.disclosure }}
          </p>
          <FlowDiagramView
            v-if="post.flow && !hasContextualFlow"
            :flow="post.flow"
          />

          <!-- Content Renderer -->
          <article
            :dir="locale === 'fa' ? 'rtl' : 'ltr'"
            :class="[
              'blog-content',
              locale === 'fa' ? 'blog-content-rtl' : 'blog-content-ltr',
            ]"
            suppressHydrationWarning
          >
            <ContentRenderer
              v-if="articleBody"
              :value="articleBody"
              :components="bodyComponents"
            />
          </article>

          <!-- Share Buttons -->
          <BlogShare :title="(post as any).title" :url="canonicalUrl" />

          <section v-if="relatedPosts.length" class="my-8">
            <h2 class="mb-2 text-xl font-semibold">
              {{ t("publishing.related") }}
            </h2>
            <ul class="list-disc ps-6">
              <li v-for="item in relatedPosts" :key="item.path">
                <NuxtLink
                  class="underline"
                  :to="getPublicBlogPath(item.path)"
                  >{{ item.title }}</NuxtLink
                >
              </li>
            </ul>
          </section>
          <div class="my-5 flex flex-wrap gap-4">
            <NuxtLink
              v-if="post.project"
              class="underline"
              :to="localePath('/') + '#' + projectAnchor(post.project)"
              >{{ post.project }}</NuxtLink
            >
            <NuxtLink class="underline" :to="localePath('/resume')">{{
              t("publishing.resume")
            }}</NuxtLink>
            <button type="button" class="underline" @click="openContact">
              {{ t("publishing.contact") }}
            </button>
          </div>
          <!-- Blog Navigation (Prev/Next) -->
          <BlogNavigation :prev="prevPost" :next="nextPost" />
        </div>

        <!-- Sidebar: Table of Contents (Desktop) -->
        <aside
          v-if="(post as any).body?.toc?.links?.length"
          class="hidden lg:block"
        >
          <div class="sticky top-24">
            <BlogTableOfContents :toc="(post as any).body.toc" />
          </div>
        </aside>
      </div>
    </div>
  </UContainer>
</template>
