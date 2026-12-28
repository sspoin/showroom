/* =====================================================
   order.js : النجمة، العدد، نص الطلب، الإرسال لواتساب
   ===================================================== */

const byId = id => document.getElementById(id);
const findProduct = id => PRODUCTS.find(p => p.id === id && p.show);

/* ===== القائمة المختارة : تبقى محفوظة في متصفح التاجر =====
   الشكل: { "رقم المنتج": { qty: 1, details: ["الضمان"] } }   */
const STORE_KEY = "lvtopsun-order";
let cart = {};
try { cart = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { cart = {}; }
Object.keys(cart).forEach(id => { if (!findProduct(id)) delete cart[id]; });

/* ===== بدء طلب جديد =====
   بعد الإرسال نحفظ وقت الإرسال. إذا رجع التاجر بعد هذي المدة
   تتفرغ القائمة وحدها، حتى ما يرسل طلبه القديم بالغلط        */
const CLEAR_AFTER_HOURS = 12;
const SENT_KEY = "lvtopsun-sent";
let sentAt = 0;
try { sentAt = Number(localStorage.getItem(SENT_KEY)) || 0; } catch (e) {}

function setSent(time) {
  sentAt = time;
  try { localStorage.setItem(SENT_KEY, time); } catch (e) {}
}

function newOrder() {
  cart = {};
  saveCart();
}

function clearOldOrder() {
  if (sentAt && Date.now() - sentAt > CLEAR_AFTER_HOURS * 3600000) {
    newOrder();
    if (byId("orderSheet").open) renderOrder();
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) clearOldOrder(); });

function saveCart() {
  setSent(0);                                          // أي تعديل يعني القائمة بعدها ما انرسلت
  try { localStorage.setItem(STORE_KEY, JSON.stringify(cart)); } catch (e) {}
  refreshStars();
}

/* ===== النجمة ===== */
function toggleProduct(id) {
  if (cart[id]) delete cart[id];
  else cart[id] = { qty: 1, details: [] };
  saveCart();
}

function toggleDetail(id, label) {
  if (!cart[id]) cart[id] = { qty: 1, details: [] };   // نجمة التفصيل تختار المنتج أيضاً
  const list = cart[id].details;
  const at = list.indexOf(label);
  if (at > -1) list.splice(at, 1); else list.push(label);
  saveCart();
}

/* تحديث كل النجوم والعداد في الصفحة */
let lastCount = null;
function refreshStars() {
  document.querySelectorAll("[data-star]").forEach(b => {
    const { star, detail } = b.dataset;
    const on = detail ? !!cart[star]?.details.includes(detail) : !!cart[star];
    b.setAttribute("aria-pressed", on);
    const text = b.querySelector("[data-star-text]");
    if (text) text.textContent = on ? "تم التحديد" : "تحديد المنتج";
  });
  const n = Object.keys(cart).length, badge = byId("cartCount");
  badge.textContent = n;
  byId("openOrder").classList.toggle("has-items", n > 0);
  if (lastCount !== null && n !== lastCount) replay(badge, "bump");
  lastCount = n;
}

function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

/* ===== نص الطلب ===== */
function orderText() {
  const ids = Object.keys(cart);
  const blocks = ids.map((id, i) => {
    const p = findProduct(id), { qty, details } = cart[id];
    const extra = p.specs.filter(([k]) => details.includes(k)).map(([k, v]) => `${k}: ${v}`);
    return [`${i + 1}. ${p.name}`, `الموديل: ${p.model}`, `العدد: ${qty}`, ...extra].join("\n");
  });
  return [SETTINGS.orderTitle, ...blocks, `المجموع: ${totalPieces()} قطعة`].join("\n\n");
}
const totalPieces = () => Object.values(cart).reduce((sum, x) => sum + x.qty, 0);

/* ===== رسم نافذة التجهيز ===== */
function renderOrder() {
  const ids = Object.keys(cart);
  byId("orderFoot").hidden = !ids.length;
  byId("orderList").innerHTML = ids.length ? sentNote() + ids.map((id, i) => {
    const p = findProduct(id), { qty, details } = cart[id];
    return `
    <article class="line" data-line="${id}" style="--i:${i}">
      <img src="${p.image}" alt="">
      <div class="line-name"><h3>${p.name}</h3><bdi class="model">${p.model}</bdi>
        ${details.length ? `<p class="line-details">مع: ${details.join("، ")}</p>` : ""}</div>
      <button class="round small" type="button" data-remove aria-label="حذف ${p.name}">${icon("trash")}</button>
      <div class="qty">
        <button class="round" type="button" data-step="1" aria-label="زيادة">${icon("plus")}</button>
        <input class="slider" type="range" min="1" max="${SETTINGS.sliderMax}" value="${qty}" aria-label="عدد ${p.name}">
        <button class="round" type="button" data-step="-1" aria-label="تقليل">${icon("minus")}</button>
        <input class="number" type="number" inputmode="numeric" min="1" max="${SETTINGS.quantityMax}" value="${qty}" aria-label="اكتب عدد ${p.name}">
      </div>
    </article>`;
  }).join("") + newOrderButton() : `<div class="empty">${icon("star")}<p>ما اخترت شي بعد.<br>اضغط النجمة على أي منتج ويطلع هنا.</p></div>`;
  document.querySelectorAll(".line").forEach(line => paintQty(line, cart[line.dataset.line].qty));
  updateTotal();
}

const sentNote = () => sentAt ? `<p class="line-details" style="padding-bottom:12px">فتحنا واتساب وبيه هذي القائمة. إذا أرسلتها، ابدأ طلب جديد من الأسفل.</p>` : "";
const newOrderButton = () => `<button class="plain" id="newOrder" type="button" style="width:100%;margin:6px 0 18px">بدء طلب جديد</button>`;

/* تلوين المقبض وتحديث الرقم */
function paintQty(line, qty, keepNumber) {
  const slider = line.querySelector(".slider"), number = line.querySelector(".number");
  slider.value = qty;
  slider.style.setProperty("--p", (slider.value - 1) / (SETTINGS.sliderMax - 1));   // من 0 إلى 1
  if (!keepNumber) number.value = qty;
}

function setQty(line, value, keepNumber) {
  const qty = Math.min(SETTINGS.quantityMax, Math.max(1, Math.round(Number(value)) || 1));
  cart[line.dataset.line].qty = qty;
  paintQty(line, qty, keepNumber);
  saveCart();
  updateTotal();
}

function updateTotal() {
  byId("orderTotal").textContent = totalPieces();
  byId("sendOrder").href = `https://wa.me/${SETTINGS.whatsapp}?text=${encodeURIComponent(orderText())}`;
}

/* ===== النسخ والرسالة الصغيرة ===== */
async function copyText(text, message) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); }
  catch (e) {                                          // طريقة بديلة للمتصفحات القديمة
    const box = document.createElement("textarea");
    box.value = text;
    (document.querySelector("dialog[open]") || document.body).append(box);
    box.select();
    ok = document.execCommand("copy");
    box.remove();
  }
  toast(ok ? message : "تعذر النسخ، جرب مرة ثانية");
}

let toastTimer;
function toast(message) {
  const t = byId("toast");
  t.textContent = message;
  if (t.showPopover) { if (t.matches(":popover-open")) t.hidePopover(); t.showPopover(); }
  replay(t, "show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove("show"); if (t.hidePopover) t.hidePopover(); }, 2200);
}

/* ===== أحداث النافذة ===== */
byId("closeOrder").innerHTML = icon("close");

byId("orderList").addEventListener("input", e => {
  const line = e.target.closest(".line");
  if (e.target.matches(".slider")) setQty(line, e.target.value);
  if (e.target.matches(".number") && e.target.value) setQty(line, e.target.value, true);
});
byId("orderList").addEventListener("change", e => {
  if (e.target.matches(".number")) setQty(e.target.closest(".line"), e.target.value);
});
byId("orderList").addEventListener("click", e => {
  const again = e.target.closest("#newOrder");
  if (again) {
    // إذا القائمة بعدها ما انرسلت، نطلب ضغطة ثانية للتأكيد
    if (!sentAt && !again.dataset.sure) {
      again.dataset.sure = "1";
      again.textContent = "اضغط مرة ثانية لمسح القائمة";
      setTimeout(() => { delete again.dataset.sure; again.textContent = "بدء طلب جديد"; }, 3000);
      return;
    }
    newOrder();
    renderOrder();
    toast("القائمة فارغة، اختار طلبك الجديد");
    return;
  }
  const line = e.target.closest(".line");
  if (!line) return;
  const step = e.target.closest("[data-step]");
  if (step) setQty(line, cart[line.dataset.line].qty + Number(step.dataset.step));
  if (e.target.closest("[data-remove]")) {
    delete cart[line.dataset.line];
    saveCart();
    line.classList.add("leaving");
    setTimeout(renderOrder, 260);
  }
});
byId("copyOrder").onclick = () => copyText(orderText(), "تم نسخ القائمة");
byId("sendOrder").onclick = () => {
  copyText(orderText(), "تم النسخ، ودا يفتح واتساب");
  setSent(Date.now());
  setTimeout(renderOrder, 800);
};

clearOldOrder();