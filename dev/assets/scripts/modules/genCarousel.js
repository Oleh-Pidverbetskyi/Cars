export default function genSlider() {
  const root = document.querySelector("[data-product-carousel]");
  if (!root || root.dataset.inited) return;
  root.dataset.inited = "1";

  const mainEl = root.querySelector("#product-carousel");
  const thumbsEl = root.querySelector("#thumbnails");
  if (!mainEl || !thumbsEl) return;

  const thumbs = new Splide(thumbsEl, {
    gap: 8,
    pagination: false,
    arrows: true,
    drag: true,
    autoplay: false,
    focus: "center",
    perPage: 2,
    breakpoints: {
      850: { perPage: 3 },
      600: { perPage: 3 },
      480: { perPage: 2 },
    },
  });

  const main = new Splide(mainEl, {
    type: "loop",
    rewind: true,
    pagination: false,
    arrows: false,
    autoplay: true,
    pauseOnHover: true,
    updateOnMove: true,
  });

  thumbs.mount();
  main.sync(thumbs).mount();

  const thumbLinks = Array.from(thumbsEl.querySelectorAll(".product__item"));
  function setActive(i) {
    thumbLinks.forEach((el) => el.classList.remove("product__active"));
    if (thumbLinks[i]) thumbLinks[i].classList.add("product__active");
  }
  setActive(main.index);
  main.on("move", (newIndex) => setActive(newIndex));

  thumbLinks.forEach((link, idx) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      main.go(idx);
    });
  });
}
