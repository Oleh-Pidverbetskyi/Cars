let map;
let marker;

export default function initLeafletMap() {
  const mapButtons = document.querySelectorAll(".locations__map-btn");
  const locationItems = document.querySelectorAll(".locations__item");

  // Ініціалізація карти
  map = L.map("map").setView([50.4501, 30.5234], 10);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);

  marker = L.marker([50.4501, 30.5234]).addTo(map);

  // Клік по кнопці карти
  mapButtons.forEach((btn, index) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      showLocation(btn, index);
    });
  });

  // Клік по всьому елементу
  locationItems.forEach((item, index) => {
    item.addEventListener("click", () => {
      const btn = item.querySelector(".locations__map-btn");
      showLocation(btn, index);
    });
  });

  function showLocation(btn, index) {
    const lat = parseFloat(btn.dataset.lat);
    const lng = parseFloat(btn.dataset.lng);
    const title = btn.dataset.title;
    const address = btn.dataset.address;

    // Оновлюємо позицію
    map.setView([lat, lng], 15);
    marker.setLatLng([lat, lng]);

    // Popup
    marker
      .bindPopup(
        `
      <div style="padding: 4px;">
        <strong>${title}</strong><br>
        ${address}
      </div>
    `
      )
      .openPopup();

    // Активний стан
    locationItems.forEach((item) => item.classList.remove("active"));
    locationItems[index].classList.add("active");

    // Скрол до карти на мобільних
    if (window.innerWidth <= 1024) {
      document.getElementById("map").scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }
}
