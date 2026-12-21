<template>
  <UModal
    v-model:open="open"
    :title="t('consulting.cta')"
    :description="label('privacy')"
    :content="{ onCloseAutoFocus: restoreFocus }"
    :ui="{
      content: 'sm:max-w-2xl z-[80]',
      overlay: 'z-[70]',
      header: 'shrink-0 pe-14 sm:pe-16',
      title: 'text-lg leading-snug',
      description: 'text-default text-xs leading-relaxed',
      body: 'overscroll-contain',
    }"
  >
    <template #close="{ ui }">
      <UButton
        :class="ui.close()"
        class="size-11 justify-center"
        color="neutral"
        variant="ghost"
        icon="i-mdi-close"
        :aria-label="t('hero.close')"
      />
    </template>
    <template #body>
      <form
        v-show="!draft"
        id="consulting-form"
        novalidate
        autocomplete="off"
        class="space-y-4 text-start text-sm"
        @submit.prevent="reviewInquiry"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div
            v-for="field in fields"
            :key="field"
            class="min-w-0"
            :class="{ 'sm:col-span-2': multiline(field) }"
          >
            <label
              :for="'consulting-' + field"
              class="mb-1 block font-medium text-highlighted"
            >
              {{ label(field) }}
              <span
                v-if="optional.has(field)"
                class="text-xs font-normal text-muted"
                >({{ label("optional") }})</span
              >
              <span v-else aria-hidden="true">*</span>
            </label>
            <select
              v-if="options[field]"
              v-bind="attributes(field)"
              v-model="values[field]"
            >
              <option value="">
                {{ label(field === "service" ? "choose" : "optional") }}
              </option>
              <option
                v-for="option in options[field]"
                :key="option.value"
                :value="option.value"
              >
                {{ option.text }}
              </option>
            </select>
            <textarea
              v-else-if="multiline(field)"
              v-bind="attributes(field)"
              v-model="values[field]"
              dir="auto"
              :rows="field === 'challenge' ? 3 : 2"
              :placeholder="label(field + 'Hint')"
            />
            <input
              v-else
              v-bind="attributes(field)"
              v-model="values[field]"
              :type="field === 'email' ? 'email' : 'text'"
              :dir="field === 'email' ? 'ltr' : 'auto'"
              :placeholder="
                field === 'profession'
                  ? label('professionHint')
                  : field === 'email'
                    ? 'name@example.com'
                    : undefined
              "
            />
            <p
              v-if="errors[field]"
              :id="'error-' + field"
              role="alert"
              class="mt-1 text-red-700 dark:text-error"
            >
              {{ errors[field] }}
            </p>
          </div>
        </div>
        <UButton type="submit" :class="primaryClass">{{
          label("reviewInquiry")
        }}</UButton>
      </form>
      <div
        v-if="draft"
        id="consulting-review"
        class="space-y-4 text-start text-sm"
      >
        <h3
          ref="reviewHeading"
          tabindex="-1"
          class="text-base font-semibold leading-snug text-highlighted"
        >
          {{ label("reviewInquiry") }}
        </h3>
        <p id="consulting-draft-instructions">
          {{ label(draft.fullHref ? "manual" : "long") }}
          <bdi
            dir="ltr"
            class="inline-block max-w-full font-semibold break-all select-all"
            >{{ contact.email }}</bdi
          >
        </p>
        <div>
          <label for="consulting-preview" class="mb-1 block font-medium">{{
            label("preview")
          }}</label>
          <textarea
            id="consulting-preview"
            :class="controlClass"
            readonly
            rows="7"
            dir="auto"
            :value="draft.body"
          />
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-if="draft.fullHref"
            type="button"
            :class="primaryClass"
            icon="i-mdi-email-outline"
            aria-describedby="consulting-draft-instructions"
            data-consulting-email
            @click="openDraft(draft.fullHref)"
            >{{ label("open") }}</UButton
          >
          <UButton
            type="button"
            :class="draft.fullHref ? actionClass : primaryClass"
            :color="draft.fullHref ? 'neutral' : 'primary'"
            :variant="draft.fullHref ? 'soft' : 'solid'"
            data-consulting-copy
            @click="copyInquiry"
            >{{ label("copy") }}</UButton
          >
          <UButton
            v-if="!draft.fullHref"
            type="button"
            :class="actionClass"
            color="neutral"
            variant="soft"
            aria-describedby="consulting-draft-instructions"
            data-consulting-email
            @click="openDraft(draft.subjectOnlyHref)"
            >{{ label("openBlank") }}</UButton
          >
          <UButton
            type="button"
            :class="actionClass"
            color="neutral"
            variant="ghost"
            data-consulting-edit
            @click="editInquiry"
            >{{ label("edit") }}</UButton
          >
        </div>
      </div>
      <p role="status" aria-live="polite" class="text-sm">{{ status }}</p>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { contact } from "@/data/contact";
import { consultingAreas, consultingContent } from "@/data/consulting";
import { buildConsultingDraft } from "@/utils/consultingDraft";

const emit = defineEmits<{ closed: [] }>();
const open = ref(true);
function restoreFocus(event: Event) {
  event.preventDefault();
  emit("closed");
}
const { locale, t } = useI18n();
const label = (key: string) => t("consulting.form." + key);
const fields = [
  "name",
  "email",
  "profession",
  "service",
  "challenge",
  "familiarity",
  "engagement",
  "context",
] as const;
type Field = (typeof fields)[number];
type Option = { value: string; text: string };
const optional = new Set<Field>(["familiarity", "engagement", "context"]);
const limits: Partial<Record<Field, number>> = {
  name: 100,
  email: 254,
  profession: 120,
  challenge: 1200,
  context: 1200,
};
const multiline = (field: Field) =>
  field === "challenge" || field === "context";
const choices = (...keys: string[]) =>
  keys.map((value) => ({ value, text: label(value) }));
const options = computed<Partial<Record<Field, Option[]>>>(() => ({
  service: [
    ...consultingAreas.map(({ id }) => ({
      value: id,
      text: consultingContent[locale.value === "fa" ? "fa" : "en"].areas[id]
        .title,
    })),
    ...choices("unsure"),
  ],
  familiarity: choices("new", "occasional", "regular"),
  engagement: choices(
    "training",
    "review",
    "implementation",
    "ongoing",
    "unsure",
  ),
}));
const values = reactive<Record<Field, string>>({
  name: "",
  email: "",
  profession: "",
  service: "",
  challenge: "",
  familiarity: "",
  engagement: "",
  context: "",
});
const errors = ref<Partial<Record<Field, string>>>({});
const status = ref("");
const draft = shallowRef<ReturnType<typeof buildConsultingDraft> | null>(null);
const reviewHeading = ref<HTMLElement | null>(null);
const actionClass = "min-h-11 justify-center whitespace-normal";
const primaryClass =
  actionClass +
  " bg-primary-700 hover:bg-primary-800 dark:bg-primary-300 dark:text-gray-950 dark:hover:bg-primary-200";
const controlClass =
  "block min-h-11 w-full min-w-0 rounded-lg bg-default px-3 py-2 text-base text-highlighted placeholder:text-muted ring ring-accented focus-visible:outline-2 focus-visible:outline-primary sm:text-sm";
function attributes(field: Field) {
  return {
    id: "consulting-" + field,
    name: field,
    class: controlClass,
    required: !optional.has(field),
    "aria-invalid": !!errors.value[field],
    "aria-describedby": errors.value[field] ? "error-" + field : undefined,
    // Native selects commit on change. Re-rendering on input can reset the selection first.
    [options.value[field] ? "onChange" : "onInput"]: () => {
      delete errors.value[field];
    },
  };
}

let copyAttempt = 0;
async function reviewInquiry() {
  if (draft.value) return;
  errors.value = {};
  const lines: string[] = [];
  for (const field of fields) {
    const value = values[field].trim();
    const max = limits[field];
    const list = options.value[field];
    const choice = list?.find((item) => item.value === value);
    if (!value) {
      if (!optional.has(field)) errors.value[field] = label("required");
      continue;
    }
    if (max && value.length > max)
      errors.value[field] = t("consulting.form.limit", { max });
    else if (list && !choice) errors.value[field] = label("invalid");
    else if (
      field === "email" &&
      (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value) ||
        (document.getElementById("consulting-email") as HTMLInputElement)
          .validity.typeMismatch)
    )
      errors.value[field] = label("invalidEmail");
    lines.push(label("draftLabels." + field) + ": " + (choice?.text ?? value));
  }
  const invalid = fields.find((field) => errors.value[field]);
  if (invalid) {
    await nextTick();
    document.getElementById("consulting-" + invalid)?.focus();
    return;
  }
  draft.value = buildConsultingDraft(contact.email, label("subject"), lines);
  await nextTick();
  reviewHeading.value?.focus();
}

async function editInquiry() {
  copyAttempt++;
  draft.value = null;
  status.value = "";
  await nextTick();
  document.getElementById("consulting-name")?.focus();
}

async function copyInquiry() {
  if (!draft.value) return;
  const current = ++copyAttempt;
  try {
    await navigator.clipboard.writeText(draft.value.body);
    if (copyAttempt === current) status.value = label("copied");
  } catch {
    if (copyAttempt === current) status.value = label("failed");
  }
}

function openDraft(href: string) {
  const link = document.createElement("a");
  link.href = href;
  document.body.append(link);
  link.click();
  link.remove();
}
</script>
