<template>
  <section
    id="mentorship"
    class="section-spacing"
    aria-labelledby="mentorship-title"
  >
    <UContainer>
      <div id="ai-consulting" class="section-header justify-between">
        <h2 id="mentorship-title" class="section-title">
          {{ t("nav.mentorship") }}
        </h2>
        <div
          role="tablist"
          aria-labelledby="mentorship-title"
          class="grid w-full grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 sm:w-auto dark:bg-gray-800"
          @keydown="moveFocus"
          @focusout="resetFocus"
        >
          <button
            v-for="id in offerings"
            :key="id"
            :id="id + '-tab'"
            type="button"
            role="tab"
            :aria-selected="selected === id"
            :aria-controls="id + '-panel'"
            :tabindex="focused === id ? 0 : -1"
            class="min-h-11 cursor-pointer rounded-lg px-2 py-2 text-sm font-semibold text-balance focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-4"
            :class="
              selected === id
                ? 'bg-white text-primary-700 shadow-sm dark:bg-gray-950 dark:text-primary-300'
                : 'text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700'
            "
            @focus="focused = id"
            @click="select(id)"
          >
            {{
              t(id === "mentorship" ? "consulting.career" : "consulting.tab")
            }}
          </button>
        </div>
      </div>
      <div
        id="mentorship-panel"
        role="tabpanel"
        aria-labelledby="mentorship-tab"
        :hidden="selected !== 'mentorship'"
        tabindex="0"
        class="rounded-lg border border-gray-200/70 bg-white/75 p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-900/45"
      >
        <div
          class="grid gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-start"
        >
          <div class="space-y-3">
            <div>
              <UBadge
                color="primary"
                variant="soft"
                size="sm"
                class="mb-2.5 rounded-full"
              >
                {{ content.eyebrow }}
              </UBadge>

              <div class="mb-2.5 flex items-start gap-3 text-start">
                <UIcon
                  name="i-mdi-account-supervisor-outline"
                  class="mt-0.5 shrink-0 text-xl text-primary-500 dark:text-primary-300"
                  aria-hidden="true"
                />
                <h3 class="section-title">
                  {{ content.title }}
                </h3>
              </div>

              <div
                class="max-w-xl space-y-1.5 text-start text-sm leading-relaxed text-gray-700 dark:text-gray-300"
              >
                <p>{{ content.introduction }}</p>
                <p class="border-s-2 border-primary-400 ps-3">
                  {{ content.background }}
                </p>
                <p class="text-gray-600 dark:text-gray-400">
                  {{ content.support }}
                </p>
              </div>
            </div>

            <ul
              class="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
              :aria-label="content.attributesLabel"
            >
              <li
                v-for="attribute in content.attributes"
                :key="attribute.label"
                class="flex items-center gap-2 rounded-lg border border-gray-200/50 bg-gray-50/60 px-2.5 py-1.5 text-sm font-medium text-gray-800 dark:border-gray-700/35 dark:bg-gray-950/20 dark:text-gray-200"
              >
                <UIcon
                  :name="attribute.icon"
                  class="shrink-0 text-base text-primary-600 dark:text-primary-300"
                  aria-hidden="true"
                />
                <span>{{ attribute.label }}</span>
              </li>
            </ul>

            <div>
              <UButton
                :to="mentorshipMailTo"
                @click="track('Mentorship Inquiry')"
                icon="i-mdi-email-outline"
                color="primary"
                size="md"
                class="w-full justify-center rounded-lg px-5 font-semibold shadow-sm transition-shadow hover:shadow-md sm:w-auto"
              >
                {{ content.ctaLabel }}
              </UButton>
            </div>
          </div>

          <div class="grid gap-1.5 sm:grid-cols-2">
            <article
              v-for="area in content.areas"
              :key="area.title"
              class="h-full"
            >
              <UCard :ui="areaCardUi" class="h-full">
                <div class="flex h-full gap-2.5 text-start">
                  <div
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-primary-600 dark:bg-primary-400/10 dark:text-primary-300"
                    aria-hidden="true"
                  >
                    <UIcon :name="area.icon" class="text-base" />
                  </div>
                  <div class="min-w-0">
                    <h4
                      class="text-sm font-semibold leading-snug text-gray-950 dark:text-gray-50"
                    >
                      {{ area.title }}
                    </h4>
                    <p
                      class="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300"
                    >
                      {{ area.description }}
                    </p>
                  </div>
                </div>
              </UCard>
            </article>
          </div>
        </div>

        <div
          class="mt-3 border-t border-gray-200/60 pt-3 dark:border-gray-700/40"
        >
          <div class="mb-2 flex items-center gap-2 text-start">
            <UIcon
              name="i-mdi-compass-outline"
              class="text-lg text-primary-600 dark:text-primary-300"
              aria-hidden="true"
            />
            <h4 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {{ content.processTitle }}
            </h4>
          </div>

          <ol class="grid gap-1.5 sm:grid-cols-3">
            <li v-for="(step, index) in content.processSteps" :key="step.title">
              <UCard :ui="processCardUi" class="h-full">
                <div class="flex h-full gap-2.5 text-start">
                  <span
                    class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-500/10 text-xs font-semibold text-primary-700 dark:bg-primary-400/10 dark:text-primary-200"
                    aria-hidden="true"
                  >
                    {{ index + 1 }}
                  </span>
                  <span class="min-w-0">
                    <span
                      class="block text-sm font-semibold text-gray-950 dark:text-gray-50"
                    >
                      {{ step.title }}
                    </span>
                    <span
                      class="mt-1 block text-xs leading-relaxed text-gray-600 dark:text-gray-300"
                    >
                      {{ step.description }}
                    </span>
                  </span>
                </div>
              </UCard>
            </li>
          </ol>
        </div>

        <aside
          class="mt-2 text-start text-xs leading-relaxed text-gray-600 dark:text-gray-300"
          role="note"
        >
          {{ content.expectationsNote }}
        </aside>
      </div>
      <div
        id="ai-consulting-panel"
        role="tabpanel"
        aria-labelledby="ai-consulting-tab"
        :hidden="selected !== 'ai-consulting'"
        tabindex="0"
      >
        <ConsultingPanel :active="selected === 'ai-consulting'" />
      </div>
    </UContainer>
  </section>
</template>

<script setup lang="ts">
import { contact } from "@/data/contact";
import { mentorshipContent } from "@/data/mentorship";
import ConsultingPanel from "./ConsultingPanel.vue";

const { locale, t } = useI18n();
const router = useRouter();
const offerings = ["mentorship", "ai-consulting"] as const;
type Offering = (typeof offerings)[number];
// Fragments are client-only. Keep the first render identical to the HTML.
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
});
const selected = computed<Offering>(() =>
  mounted.value && router.currentRoute.value.hash === "#ai-consulting"
    ? "ai-consulting"
    : "mentorship",
);
const focused = ref<Offering>("mentorship");
watch(selected, (id) => {
  focused.value = id;
  const active = document.activeElement;
  if (
    active?.closest("#mentorship [role=tablist]") ||
    active?.closest("#mentorship [role=tabpanel]")
  ) {
    document.getElementById(id + "-tab")?.focus({ preventScroll: true });
  }
});

function resetFocus(event: FocusEvent) {
  if (
    !(event.currentTarget as HTMLElement).contains(
      event.relatedTarget as Node | null,
    )
  )
    focused.value = selected.value;
}

function moveFocus(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const forward = (event.key === "ArrowRight") !== (locale.value === "fa");
  const index =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? offerings.length - 1
        : (offerings.indexOf(focused.value) +
            (forward ? 1 : -1) +
            offerings.length) %
          offerings.length;
  document.getElementById(offerings[index] + "-tab")?.focus();
}

function select(id: Offering) {
  const { path, query, hash } = router.currentRoute.value;
  if (hash !== "#" + id) router.push({ path, query, hash: "#" + id });
}
const track = usePortfolioAnalytics();

const content = computed(() =>
  locale.value === "fa" ? mentorshipContent.fa : mentorshipContent.en,
);

const mentorshipMailTo = `mailto:${contact.email}?subject=Mentorship%20fit%20discussion`;

const areaCardUi = {
  root: "h-full rounded-lg border border-gray-200/45 bg-white/70 shadow-none ring-0 dark:border-gray-700/30 dark:bg-gray-900/45",
  body: "h-full p-2.5 sm:p-2.5",
} as const;

const processCardUi = {
  root: "h-full rounded-lg border border-gray-200/40 bg-gray-50/50 shadow-none ring-0 dark:border-gray-700/30 dark:bg-gray-950/20",
  body: "h-full p-2.5 sm:p-2.5",
} as const;
</script>
