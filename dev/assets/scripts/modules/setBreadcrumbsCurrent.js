export default function setBreadcrumbsCurrent() {
  const breadcrumbs = document.querySelector(".breadcrumbs");
  if (!breadcrumbs) return;

  const items = breadcrumbs.querySelectorAll(".breadcrumbs__item");
  if (!items.length) return;

  const pathParts = window.location.pathname.split("/").filter(Boolean);

  // Якщо це головна сторінка
  if (pathParts.length === 0) {
    const last = items[items.length - 1];
    if (last && !last.querySelector("a")) {
      last.textContent = "Головна";
      last.setAttribute("aria-current", "page");
      last.classList.add("breadcrumbs__item--active");
    }
    return;
  }

  const pageNames = {
    main: "Головна",
    production: "Продукція",
    buy: "Де придбати",
    install: "Де встановити",
    support: "Тех.підтримка",
    contacts: "Контакти",
    product: "Продукція",
  };

  items.forEach((item, index) => {
    if (index === 0) return;

    const pathIndex = index - 1;
    if (pathIndex >= pathParts.length) return;

    const segment = pathParts[pathIndex];
    const pageName = segment.endsWith(".html")
      ? segment.replace(".html", "")
      : segment;

    const displayName = pageNames[pageName] || pageName;

    if (pathIndex === pathParts.length - 1) {
      item.textContent = displayName;
      item.setAttribute("aria-current", "page");
      item.classList.add("breadcrumbs__item--active");

      const link = item.querySelector("a");
      if (link) {
        item.textContent = displayName;
      }
    } else {
      const existingLink = item.querySelector("a");
      const link = existingLink || document.createElement("a");

      link.textContent = displayName;
      link.href = "/" + pathParts.slice(0, pathIndex + 1).join("/");
      link.classList.add("breadcrumbs__link");

      if (!existingLink) {
        item.innerHTML = "";
        item.appendChild(link);
      }
    }
  });
}
