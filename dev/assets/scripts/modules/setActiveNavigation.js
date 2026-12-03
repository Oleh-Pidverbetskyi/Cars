export default function setActiveNavigation() {
  const currentPath = window.location.pathname;
  console.log("🔍 Current path:", currentPath);

  const navLinks = document.querySelectorAll(
    ".navigation .navigation__link, .navigation-mobile .navigation__link"
  );

  navLinks.forEach((link) => link.classList.remove("navigation__link-active"));

  navLinks.forEach((link) => {
    const href = link.getAttribute("href");

    if (currentPath.includes("main.html") && href === "/") {
      link.classList.add("navigation__link-active");
    }

    const pathParts = currentPath.split("/");
    const fileName = pathParts[pathParts.length - 1];
    const pageName = fileName.replace(".html", "");

    if (pageName !== "main" && href === `/${pageName}`) {
      link.classList.add("navigation__link-active");
    }
  });
}
