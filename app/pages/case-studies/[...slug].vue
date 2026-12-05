<script setup lang="ts">
// Remount when navigating between documents so a missing destination raises a fresh 404.
definePageMeta({ key: (route) => route.path });
</script>

<template><PublicationPage section="case-studies" /></template>
