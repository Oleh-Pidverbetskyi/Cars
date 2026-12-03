// modules/langSwitcher.js
export default function initLangSwitcher() {
  const langItems = document.querySelectorAll("[data-lang]");
  const currentLang = document.querySelector(".header__lang-current");

  langItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const selectedLang = e.target.textContent;
      const langCode = e.target.dataset.lang;

      currentLang.textContent = selectedLang;

      // Тут логіка зміни мови (localStorage, редірект, і18n)
      localStorage.setItem("selectedLang", langCode);
      // window.location.href = `/${langCode}${window.location.pathname}`;
    });
  });
}
