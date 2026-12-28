/* =====================================================
   showroom.js : الصفحات والتنقل بينها
   الروابط:  #/  الرئيسية      #/battery  #/inverter  القسم
             #/p/رقم-المنتج  صفحة المنتج     #/order  التجهيز
   ===================================================== */

const view = byId("view");
const sheet = byId("orderSheet");
const visible = PRODUCTS.filter(p => p.show);

byId("brand").textContent = SETTINGS.brand;
byId("footer").textContent = SETTINGS.footer;

/* زر النجمة : يستعمل في كل مكان */
const starButton = (p, cls = "star") =>
  `<button class="${cls}" type="button" data-star="${p.id}" aria-label="تحديد ${p.name}">${icon("star")}</button>`;

/* ===== 1. الصفحة الرئيسية ===== */
function homePage() {
  return `
  <section class="hero">
    <h1 class="words">${splitWords(SETTINGS.heroTitle)}</h1>
    <p class="fade" style="--i:5">${SETTINGS.heroText}</p>
  </section>
  <nav class="doors">
    ${Object.entries(SECTIONS).map(([type, s], i) => `
    <a class="door" href="#/${type}" style="--i:${i}">
      <img src="${s.image}" alt="">
      <span>${s.title}</span>
    </a>`).join("")}
  </nav>`;
}

/* ===== 2. صفحة القسم : زر لكل منتج ===== */
function sectionPage(type) {
  const items = visible.filter(p => p.type === type);
  const groups = [...new Set(items.map(p => p.group))];
  return `
  <div class="switch">
    ${Object.entries(SECTIONS).map(([t, s]) => `<a href="#/${t}" ${t === type ? 'aria-current="page"' : ""}>${s.title}</a>`).join("")}
  </div>
  <h1 class="page-title words">${splitWords(SECTIONS[type].title)}</h1>
  ${groups.length > 3 ? `<div class="chips">${groups.map((g, i) => `<button type="button" data-jump="g${i}">${g}</button>`).join("")}</div>` : ""}
  ${groups.map((g, i) => `
  <section class="group" id="g${i}">
    <h2>${g}</h2>
    <div class="tiles">
      ${items.filter(p => p.group === g).map((p, n) => `
      <div class="tile reveal" style="--i:${n}">
        <a href="#/p/${p.id}">
          <img src="${p.image}" alt="" loading="lazy">
          <strong>${p.name}</strong>
          <bdi class="model">${p.model}</bdi>
        </a>
        ${starButton(p)}
      </div>`).join("")}
    </div>
  </section>`).join("")}`;
}

/* ===== 3. صفحة المنتج ===== */
function productPage(p) {
  const detailStar = k => `<button class="star mini" type="button" data-star="${p.id}" data-detail="${k}" aria-label="تحديد ${k}">${icon("star")}</button>`;
  const main = p.specs.slice(0, 4), rest = p.specs.slice(4);
  return `
  <article class="product">
    <a class="back" href="#/${p.type}">${icon("back")}${SECTIONS[p.type].title}</a>
    <h1 class="words">${splitWords(p.name)}</h1>
    <p class="code" dir="ltr" aria-label="${p.model}">${[...p.model].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c}</span>`).join("")}</p>

    <div class="stage">
      <div class="glow"></div>
      <img src="${p.image}" alt="${p.name}">
      <div class="shadow"></div>
    </div>
    ${p.familyImage ? `<p class="family fade" style="--i:8">الصورة لعائلة المنتج، وبيها أكثر من موديل</p>` : ""}

    <div class="cards">
      ${main.map(([k, v], i) => `
      <div class="card" style="--i:${i}">${detailStar(k)}${icon(ICON_OF[k])}
        <span>${k}</span><bdi dir="${dirOf(v)}" class="${v.length > 14 ? "long" : ""}">${v}</bdi></div>`).join("")}
    </div>
    <div class="rows">
      ${rest.map(([k, v]) => `
      <div class="row reveal">${icon(ICON_OF[k])}<span>${k}</span><bdi dir="${dirOf(v)}">${v}</bdi>${detailStar(k)}</div>`).join("")}
    </div>

    <div class="actions">
      <button class="select" type="button" data-star="${p.id}">${icon("star")}<span data-star-text></span></button>
      <button class="copy" type="button" data-copy="${p.id}">${icon("copy")}<span>نسخ المعلومات</span></button>
    </div>
  </article>`;
}

/* القيمة العربية تُكتب من اليمين، والإنجليزية من اليسار */
const dirOf = text => /[\u0600-\u06FF]/.test(text) ? "rtl" : "ltr";

/* تقسيم الاسم إلى كلمات حتى تظهر كلمة بعد كلمة */
function splitWords(text) {
  return text.split(" ").map((w, i) => `<span class="word"><span style="--i:${i}">${w}</span></span>`).join(" ");
}

/* ===== 4. التنقل ===== */
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollMemory = {};
let current = null, drawing = 0;
history.scrollRestoration = "manual";
addEventListener("scroll", () => { if (current !== null && !drawing) scrollMemory[current] = scrollY; }, { passive: true });

function pageFor(route) {
  const [name, id] = route.split("/");
  if (name === "p" && findProduct(id)) return productPage(findProduct(id));
  if (SECTIONS[name]) return sectionPage(name);
  return homePage();
}

function go() {
  const route = decodeURIComponent(location.hash.replace(/^#\/?/, ""));

  if (route === "order") {
    if (current === null) draw("");
    renderOrder();
    if (!sheet.open) sheet.showModal();
    return;
  }
  if (sheet.open) sheet.close();
  if (route === current) return;

  if (current === null || calm) return draw(route);
  view.classList.add("leave");                       // الصفحة القديمة تختفي بهدوء
  clearTimeout(drawing);
  drawing = setTimeout(() => draw(route), 240);
}

function draw(route) {
  const from = current;
  current = route;
  view.classList.remove("leave");
  view.innerHTML = pageFor(route);
  const p = route.startsWith("p/") && findProduct(route.slice(2));
  document.title = p ? `${p.name} | معرض LVTOPSUN` : "معرض LVTOPSUN";
  // عند الرجوع من منتج، يرجع التاجر لنفس مكانه في القسم
  scrollTo(0, from?.startsWith("p/") && !p ? scrollMemory[route] || 0 : 0);
  drawing = 0;
  view.querySelectorAll(".reveal").forEach(el => watcher.observe(el));
  refreshStars();
}

/* العناصر تظهر عند الوصول إليها بالنزول */
const watcher = new IntersectionObserver(list => list.forEach(x => {
  if (!x.isIntersecting) return;
  x.target.classList.add("in");
  watcher.unobserve(x.target);
}), { rootMargin: "0px 0px -5% 0px" });

/* ===== 5. الضغطات ===== */
view.addEventListener("click", e => {
  const star = e.target.closest("[data-star]");
  if (star) {
    const { star: id, detail } = star.dataset;
    detail ? toggleDetail(id, detail) : toggleProduct(id);
    if (star.getAttribute("aria-pressed") === "true") replay(star, "pop");
    return;
  }
  const copy = e.target.closest("[data-copy]");
  if (copy) {
    const p = findProduct(copy.dataset.copy);
    return copyText([p.name, `الموديل: ${p.model}`, ...p.specs.map(([k, v]) => `${k}: ${v}`)].join("\n"), "تم نسخ معلومات المنتج");
  }
  const jump = e.target.closest("[data-jump]");
  if (jump) byId(jump.dataset.jump).scrollIntoView({ behavior: calm ? "auto" : "smooth" });
});

/* فتح وإغلاق نافذة التجهيز، وزر الرجوع في الهاتف يغلقها أيضاً */
let openedHere = false;
byId("openOrder").onclick = () => { openedHere = true; location.hash = "#/order"; };
function closeSheet() {
  if (openedHere) { openedHere = false; history.back(); }
  else location.replace("#/" + (current || ""));
}
byId("closeOrder").onclick = closeSheet;
sheet.addEventListener("cancel", e => { e.preventDefault(); closeSheet(); });
sheet.addEventListener("click", e => { if (e.target === sheet) closeSheet(); });

addEventListener("hashchange", go);
go();
refreshStars();
