<template>
  <div
    class="space-y-5 rounded-lg border border-gray-200/70 bg-white/75 p-4 text-start text-sm leading-relaxed text-gray-700 shadow-sm sm:p-6 dark:border-gray-700/50 dark:bg-gray-900/45 dark:text-gray-300"
  >
    <div
      class="grid items-start gap-5 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-8"
    >
      <div class="space-y-3">
        <h3 class="section-title">{{ content.title }}</h3>
        <p>{{ content.introduction }}</p>
        <p>{{ content.approach }}</p>
        <p class="border-s-2 border-primary-400 ps-3">{{ content.goal }}</p>
        <p class="text-xs leading-relaxed text-gray-600 dark:text-gray-400">
          {{ content.audience }}
        </p>
        <UButton
          id="consulting-request"
          icon="i-mdi-email-outline"
          :class="ctaClass"
          aria-haspopup="dialog"
          @click="openDialog"
          >{{ t("consulting.cta") }}</UButton
        >
      </div>
      <ul class="grid gap-x-5 gap-y-4 sm:grid-cols-2">
        <li v-for="{ id, icon } in consultingAreas" :key="id">
          <h4
            class="flex items-start gap-2 font-semibold text-gray-950 dark:text-gray-50"
          >
            <UIcon
              :name="icon"
              class="mt-0.5 size-5 shrink-0 text-primary-700 dark:text-primary-300"
              aria-hidden="true"
            />
            {{ content.areas[id].title }}
          </h4>
          <p class="mt-1 ps-7">{{ content.areas[id].description }}</p>
        </li>
      </ul>
    </div>
    <div class="rounded-lg bg-gray-50 px-4 py-3 dark:bg-gray-950/40">
      <h4 class="mb-1 font-semibold text-gray-950 dark:text-gray-50">
        {{ t("consulting.examples") }}
      </h4>
      <ul class="list-disc space-y-1 ps-5 marker:text-primary-500">
        <li v-for="example in content.examples" :key="example">
          {{ example }}
        </li>
      </ul>
    </div>
    <div>
      <h4 class="mb-3 font-semibold text-gray-950 dark:text-gray-50">
        {{ t("consulting.process") }}
      </h4>
      <ol class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <li
          v-for="(step, index) in content.steps"
          :key="step.title"
          class="flex gap-2"
        >
          <span
            aria-hidden="true"
            class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-500/10 text-xs font-semibold text-primary-700 dark:text-primary-200"
            >{{ n(index + 1) }}</span
          >
          <div>
            <strong class="font-semibold text-gray-950 dark:text-gray-50">{{
              step.title
            }}</strong>
            <p class="mt-1">{{ step.description }}</p>
          </div>
        </li>
      </ol>
    </div>
    <p
      class="border-t border-gray-200 pt-3 text-xs leading-relaxed dark:border-gray-700"
    >
      {{ content.terms }}
    </p>
    <UButton
      id="consulting-request-lower"
      icon="i-mdi-email-outline"
      :class="ctaClass"
      class="sm:hidden"
      aria-haspopup="dialog"
      @click="openDialog"
      >{{ t("consulting.cta") }}</UButton
    >
    <ConsultingDialog v-if="open" @closed="close" />
  </div>
</template>

<script setup lang="ts">
import { consultingAreas, consultingContent } from "@/data/consulting";

const props = defineProps<{ active: boolean }>();
const ConsultingDialog = defineAsyncComponent(
  () => import("./ConsultingDialog.vue"),
);
const { locale, t, n } = useI18n();
const content = computed(
  () => consultingContent[locale.value === "fa" ? "fa" : "en"],
);
const open = ref(false);
const ctaClass =
  "min-h-11 w-full justify-center rounded-lg bg-primary-700 px-4 font-semibold whitespace-normal hover:bg-primary-800 sm:w-auto dark:bg-primary-300 dark:text-gray-950 dark:hover:bg-primary-200";
let opener: HTMLElement | null = null;
function openDialog(event: MouseEvent) {
  opener = event.currentTarget as HTMLElement;
  open.value = true;
}
watch(
  () => props.active,
  () => {
    open.value = false;
    opener = null;
  },
);
function close() {
  open.value = false;
  const target = opener?.getClientRects().length
    ? opener
    : document.getElementById("consulting-request");
  target?.focus();
  opener = null;
}
</script>
