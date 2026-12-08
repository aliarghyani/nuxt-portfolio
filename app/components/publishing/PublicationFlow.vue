<script setup lang="ts">
defineProps<{
  contextual?: boolean;
  flow: {
    title: string;
    steps: {
      title: string;
      description: string;
      inputs?: string[];
      branches?: { title: string; destination: string }[];
    }[];
  };
}>();
</script>

<template>
  <figure
    v-if="contextual"
    data-publication-flow="contextual"
    class="publication-process not-prose my-8 rounded-xl border border-default bg-elevated/40 p-4 sm:p-6"
  >
    <figcaption class="mb-5 text-lg font-semibold text-highlighted">
      {{ flow.title }}
    </figcaption>
    <ol role="list" class="m-0! list-none p-0!">
      <li v-for="(step, index) in flow.steps" :key="index" class="my-0!">
        <div v-if="index" class="flex justify-center" aria-hidden="true">
          <div class="process-connector"></div>
        </div>
        <div class="rounded-lg border border-accented bg-default">
          <details>
            <summary
              class="cursor-pointer rounded-lg px-4 py-2.5 font-semibold text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {{ step.title }}
            </summary>
            <p class="my-0! px-4 pb-3 text-sm text-muted">
              {{ step.description }}
            </p>
          </details>
          <div
            v-if="step.inputs"
            role="list"
            class="flex flex-wrap gap-2 px-4 pb-3"
          >
            <div
              v-for="input in step.inputs"
              :key="input"
              role="listitem"
              class="rounded-md border border-default bg-elevated px-2.5 py-1 text-sm text-highlighted"
            >
              {{ input }}
            </div>
          </div>
        </div>
        <div
          v-if="step.branches"
          role="list"
          class="process-branches relative grid gap-2 ms-3 border-s-2 border-primary ps-3 pt-2.5 sm:ms-0 sm:border-0 sm:ps-0 sm:pt-[1.15rem]"
          :style="{ '--branch-count': step.branches.length }"
        >
          <span
            aria-hidden="true"
            class="absolute top-0 left-1/2 hidden h-[0.6rem] w-0.5 bg-primary sm:block"
          ></span>
          <span
            aria-hidden="true"
            class="process-branch-crossbar absolute top-[0.55rem] left-1/2 hidden h-0.5 -translate-x-1/2 bg-primary sm:block"
          ></span>
          <div
            v-for="branch in step.branches"
            :key="branch.title"
            role="listitem"
            class="process-branch min-w-0 rounded-lg border border-default bg-default px-3 py-2.5"
          >
            <span class="process-branch-stem" aria-hidden="true"></span>
            <span class="block text-sm font-semibold text-highlighted">{{
              branch.title
            }}</span>
            <span class="mt-1 block text-sm text-muted">{{
              branch.destination
            }}</span>
          </div>
        </div>
      </li>
    </ol>
  </figure>
  <figure
    v-else
    data-publication-flow="legacy"
    class="my-8 rounded-xl border border-default p-5"
  >
    <figcaption class="mb-3 text-lg font-semibold">{{ flow.title }}</figcaption>
    <ol class="list-decimal space-y-2 ps-7">
      <li v-for="(step, index) in flow.steps" :key="index">
        <details class="rounded-md border border-default px-3">
          <summary
            class="cursor-pointer py-3 font-medium focus-visible:outline-2"
          >
            {{ step.title }}
          </summary>
          <p class="pb-3">{{ step.description }}</p>
        </details>
      </li>
    </ol>
  </figure>
</template>

<style scoped>
.publication-process {
  --process-line: var(--ui-primary);
}

.process-connector {
  position: relative;
  width: 2px;
  height: 1.15rem;
  background: var(--process-line);
}

.process-connector::after {
  position: absolute;
  inset-block-end: 0;
  inset-inline-start: -3px;
  width: 8px;
  height: 5px;
  background: var(--process-line);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  content: "";
}

.process-branch {
  position: relative;
}

.process-branch-stem {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 100%;
  width: 0.75rem;
  height: 2px;
  background: var(--process-line);
}

@media (min-width: 640px) {
  .process-branches {
    grid-template-columns: repeat(var(--branch-count), minmax(0, 1fr));
  }

  .process-branch-crossbar {
    width: calc(100% - 100% / var(--branch-count));
  }

  .process-branch-stem {
    inset-block-start: -0.65rem;
    inset-inline: 50% auto;
    width: 2px;
    height: 0.65rem;
  }
}
</style>
