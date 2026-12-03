/* Body Scent — สคริปต์กลาง ใช้ร่วมทุกหน้า */
(function () {
  "use strict";

  const STORAGE_KEY = "bodyScentOrders";
  const MOODS = ["all", "fresh", "sweet", "confident", "romance"];
  const MOOD_LABELS = { all: "ทั้งหมด", fresh: "Fresh", sweet: "Sweet", confident: "Confident", romance: "Romance" };
  const NO_ITEM = "ยังไม่ได้เลือกสินค้า";

  // สร้าง element โดยใส่ข้อความผ่าน textContent เท่านั้น (กันการแทรกโค้ด)
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ใช้ได้ทั้งช่องกรอก (input/textarea) และข้อความธรรมดา (span/div)
  function setField(node, value) {
    if ("value" in node && node.tagName !== "LI") node.value = value;
    else node.textContent = value;
  }

  function readOrders() {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(data)) throw new Error("ข้อมูลคำสั่งซื้อไม่ใช่ array");
    return data;
  }

  const baht = (n) => Number(n || 0).toLocaleString("th-TH") + " บาท";

  /* ---------- product.html ---------- */
  function createCard(p) {
    const card = el("article", "product-card mood-" + p.mood);

    const img = el("img");
    img.src = p.image;
    img.alt = p.name;
    img.loading = "lazy";

    const body = el("div", "product-body");
    const meta = el("span", "product-meta");
    meta.append(el("span", "mood-dot"), [MOOD_LABELS[p.mood], p.size].filter(Boolean).join(" · "));

    const link = el("a", "btn btn--gold", "สั่งซื้อ");
    link.href = "order.html?" + new URLSearchParams({ item: p.name, price: p.price });

    body.append(
      meta,
      el("h3", "mood-title", p.name),
      el("p", "product-desc", p.description),
      el("div", "product-price", baht(p.price)),
      link
    );
    card.append(img, body);
    return card;
  }

  async function initProducts(list) {
    const bar = document.getElementById("filter-bar");
    const param = (new URLSearchParams(location.search).get("mood") || "").toLowerCase();
    let current = MOODS.includes(param) ? param : "all";
    let products = [];

    function render() {
      const shown = products.filter((p) => current === "all" || p.mood === current);
      list.replaceChildren(...shown.map(createCard));
      if (!shown.length) list.append(el("p", "", "ไม่พบสินค้า"));
      if (bar) {
        bar.querySelectorAll("button").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.mood === current))
        );
      }
    }

    try {
      const res = await fetch("products.json");
      if (!res.ok) throw new Error("HTTP " + res.status);
      products = await res.json();
    } catch (err) {
      console.error(err);
      list.replaceChildren(el("p", "", "โหลดข้อมูลสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"));
      return;
    }

    if (bar) {
      bar.classList.add("filters");
      bar.replaceChildren(...MOODS.map((mood) => {
        const button = el("button", "btn", MOOD_LABELS[mood]);
        button.type = "button";
        button.dataset.mood = mood;
        button.addEventListener("click", () => {
          current = mood;
          const url = new URL(location.href);
          if (mood === "all") url.searchParams.delete("mood");
          else url.searchParams.set("mood", mood);
          history.replaceState(null, "", url);
          render();
        });
        return button;
      }));
    }
    render();
  }

  /* ---------- order.html ---------- */
  function initOrder(form) {
    const params = new URLSearchParams(location.search);
    const item = (params.get("item") || "").trim();
    const price = Number(params.get("price"));
    const total = Number.isFinite(price) && price > 0 ? price : 0;
    const valid = item !== "" && total > 0;

    const itemsEl = document.getElementById("items");
    const totalEl = document.getElementById("total");

    function fill() {
      if (itemsEl) setField(itemsEl, item || NO_ITEM);
      if (totalEl) setField(totalEl, String(total));
    }
    fill();
    // เติมซ้ำหลังกดล้างฟอร์ม
    form.addEventListener("reset", () => setTimeout(fill, 0));

    const field = (name) => {
      const node = form.elements.namedItem(name) || document.getElementById(name);
      return node ? node.value.trim() : "";
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!valid) {
        alert("กรุณาเลือกสินค้าจากหน้าสินค้าก่อนสั่งซื้อ");
        return;
      }
      const payload = {
        customerName: field("customerName"),
        contact: field("contact"),
        items: item,
        total: total,
        note: field("note"),
        timestamp: new Date().toISOString()
      };
      if (!payload.customerName || !payload.contact) {
        alert("กรุณากรอกชื่อและช่องทางติดต่อ");
        return;
      }
      try {
        const orders = readOrders();
        orders.push(payload);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
      } catch (err) {
        console.error(err);
        alert("บันทึกคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่ หรือติดต่อร้านโดยตรง");
        return;
      }
      location.href = "thankyou.html";
    });
  }

  /* ---------- admin.html ---------- */
  function initAdmin(table) {
    const tbody = table.querySelector("tbody") || table.appendChild(el("tbody"));
    const columns = table.querySelectorAll("thead th").length || 6;

    function showMessage(text) {
      const row = el("tr");
      const cell = el("td", "", text);
      cell.colSpan = columns;
      row.append(cell);
      tbody.replaceChildren(row);
    }

    let orders;
    try {
      orders = readOrders().filter((o) => o && typeof o === "object");
    } catch (err) {
      console.error(err);
      showMessage("อ่านข้อมูลคำสั่งซื้อไม่ได้");
      return;
    }
    if (!orders.length) {
      showMessage("ยังไม่มีคำสั่งซื้อ");
      return;
    }

    const time = (o) => Date.parse(o.timestamp) || 0;
    orders.sort((a, b) => time(b) - time(a));

    tbody.replaceChildren(...orders.map((o) => {
      const row = el("tr");
      const date = time(o) ? new Date(o.timestamp).toLocaleString("th-TH") : "-";
      [date, o.customerName, o.contact, o.items, baht(o.total), o.note].forEach((value) =>
        row.append(el("td", "", value || "-"))
      );
      return row;
    }));
  }

  /* ---------- เลือกรันตาม element ที่มีในหน้า ---------- */
  function init() {
    const list = document.getElementById("product-list");
    const form = document.getElementById("orderForm");
    const table = document.getElementById("ordersTable");

    if (list) {
      list.classList.add("product-grid");
      initProducts(list);
    }
    if (form) initOrder(form);
    if (table) initAdmin(table);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
