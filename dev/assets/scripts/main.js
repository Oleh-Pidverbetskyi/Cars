"use strict";

function when(selectorOrTest, importer, runner) {
  const ok =
    typeof selectorOrTest === "function"
      ? selectorOrTest()
      : document.querySelector(selectorOrTest);

  if (!ok) return;

  importer()
    .then((m) => (runner ? runner(m) : m.default?.()))
    .catch((e) => console.error("[feature load error]", e));
}

function init() {
  when("[data-burger], .navigation-mobile", () =>
    import("./modules/burgerMenu.js")
  );

  when("[data-navigation-active]", () =>
    import("./modules/setActiveNavigation.js")
  );

  when(".header__lang", () => import("./modules/langSwitcher.js"));

  when(".locations__map-btn", () => import("./modules/leafletMap.js"));

  when("[data-breadcrumbs-current], .breadcrumbs", () =>
    import("./modules/setBreadcrumbsCurrent.js")
  );

  when(".locations__map-btn", () => import("./modules/leafletMap.js"));

  when("[data-product-carousel]", () => import("./modules/genCarousel.js"));
}
when(".header__top-tel-link, .header__top-btn-call", () =>
  import("./modules/popup.js")
);

// DOM ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
