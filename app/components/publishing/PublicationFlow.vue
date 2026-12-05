<script setup lang="ts">
defineProps<{
  flow: { title: string; steps: { title: string; description: string }[] };
}>();
</script>

<template>
  <figure class="my-8 rounded-xl border border-default p-5">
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
