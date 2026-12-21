const HOME_SECTION_HASHES = new Set([
  "#hero",
  "#mentorship",
  "#ai-consulting",
  "#skills",
  "#work",
  "#projects",
]);

export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter();
  const localePath = useLocalePath();
  const { isLocaleSwitching } = useLocaleSwitching();
  let pending: AbortController | undefined;

  function cancel() {
    pending?.abort();
  }
  router.beforeEach(cancel);
  nuxtApp.vueApp.onUnmount(cancel);

  function install() {
    const fallback = router.options.scrollBehavior;
    router.options.scrollBehavior = (to, from, savedPosition) => {
      cancel();
      if (isLocaleSwitching.value && to.path !== from.path) return false;
      if (to.path !== localePath("/") || !HOME_SECTION_HASHES.has(to.hash))
        return fallback?.(to, from, savedPosition) ?? false;

      // Both offering anchors point at the same visible, observed section.
      const id = to.hash === "#ai-consulting" ? "mentorship" : to.hash.slice(1);
      if (savedPosition && id !== "mentorship") return savedPosition;
      const controller = new AbortController();
      pending = controller;
      for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
        window.addEventListener(event, cancel, {
          passive: true,
          signal: controller.signal,
        });
      }

      const deadline = performance.now() + 5000;
      function position() {
        if (controller.signal.aborted) return;
        if (
          router.currentRoute.value.fullPath !== to.fullPath ||
          (isLocaleSwitching.value && to.path !== from.path) ||
          performance.now() >= deadline
        ) {
          controller.abort();
          return;
        }
        const section = document.getElementById(id);
        const tab = document.getElementById(to.hash.slice(1) + "-tab");
        if (
          !section ||
          (id === "mentorship" && tab?.getAttribute("aria-selected") !== "true")
        ) {
          requestAnimationFrame(position);
          return;
        }
        controller.abort();
        if (
          document.activeElement?.matches('#services a[href$="#ai-consulting"]')
        ) {
          tab?.focus({ preventScroll: true });
        }
        section.scrollIntoView({ behavior: "instant", block: "start" });
      }
      requestAnimationFrame(position);
      return false;
    };
  }

  // Nuxt replaces the initial scroll function during its app:created hook.
  install();
  nuxtApp.hook("app:created", install);
});
