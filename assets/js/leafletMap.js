let o,n;function m(){const c=document.querySelectorAll(".locations__map-btn"),s=document.querySelectorAll(".locations__item");o=L.map("map").setView([50.4501,30.5234],10),L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors"}).addTo(o),n=L.marker([50.4501,30.5234]).addTo(o),c.forEach((t,a)=>{t.addEventListener("click",e=>{e.stopPropagation(),i(t,a)})}),s.forEach((t,a)=>{t.addEventListener("click",()=>{const e=t.querySelector(".locations__map-btn");i(e,a)})});function i(t,a){const e=parseFloat(t.dataset.lat),r=parseFloat(t.dataset.lng),l=t.dataset.title,d=t.dataset.address;o.setView([e,r],15),n.setLatLng([e,r]),n.bindPopup(`
      <div style="padding: 4px;">
        <strong>${l}</strong><br>
        ${d}
      </div>
    `).openPopup(),s.forEach(p=>p.classList.remove("active")),s[a].classList.add("active"),window.innerWidth<=1024&&document.getElementById("map").scrollIntoView({behavior:"smooth",block:"start"})}}export{m as default};
