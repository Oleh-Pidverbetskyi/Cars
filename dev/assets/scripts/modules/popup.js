// call-modal.js
export default function initCallModal({
  modalId = "callModal",
  openerSelectors = [".header__top-tel-link", ".header__top-btn-call"],
  lockClass = "body--locked",
  closeAttr = "[data-close]",
  firstFocusSelector = 'input[name="name"], input, button, [tabindex]',
} = {}) {
  const body = document.body;
  const modal = document.getElementById(modalId);
  if (!modal) {
    // Нічого не ламаємо, але повертаємо заглушки
    return { open: () => {}, close: () => {}, destroy: () => {} };
  }

  const openers = [...document.querySelectorAll(openerSelectors.join(","))];
  let lastFocused = null;

  function lockScroll(lock) {
    body.classList.toggle(lockClass, !!lock);
  }

  function open(e) {
    if (e?.preventDefault) e.preventDefault(); // блокуємо tel: відкриття
    lastFocused = document.activeElement;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    lockScroll(true);

    const firstInput =
      modal.querySelector(firstFocusSelector) ||
      modal.querySelector("input, button, [tabindex]");
    firstInput?.focus();
  }

  function close() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    lockScroll(false);
    lastFocused?.focus?.();
  }

  function onOverlayClick(e) {
    if (e.target.matches(closeAttr)) close();
  }

  function onEsc(e) {
    if (e.key === "Escape" && modal.classList.contains("is-open")) close();
  }

  // Примітивний фокус-трап
  function onTrapFocus(e) {
    if (e.key !== "Tab") return;
    const focusables = modal.querySelectorAll(
      'a, button, input, textarea, select, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  // Bind
  modal.addEventListener("click", onOverlayClick);
  document.addEventListener("keydown", onEsc);
  modal.addEventListener("keydown", onTrapFocus);
  openers.forEach((el) => el.addEventListener("click", open));

  // Імітація сабміту (заміни на AJAX при потребі)
  const form = modal.querySelector(".call-modal__form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      // TODO: валідація/відправка
      form.reset();
      close();
      setTimeout(() => alert("Дякуємо! Ми скоро вам зателефонуємо."), 50);
    });
  }

  // Повертаємо керування назовні (за потреби)
  return {
    open,
    close,
    destroy() {
      modal.removeEventListener("click", onOverlayClick);
      document.removeEventListener("keydown", onEsc);
      modal.removeEventListener("keydown", onTrapFocus);
      openers.forEach((el) => el.removeEventListener("click", open));
    },
  };
}
