(function () {
  const CATEGORIES = ["SEMUA", "KEMKO", "KURTA", "JUBBA", "SIRWAL", "POLO", "PECI"];
  let allProducts = [];
  let activeCat = "SEMUA";

  const formatRupiah = (num) => {
    if (!num) return "Cek Harga";
    return "Rp" + Number(num).toLocaleString("id-ID");
  };

  async function init() {
    renderCategoryButtons();
    try {
      const res = await fetch("catalog.json?v=" + Date.now());
      const data = await res.json();
      allProducts = data.products || [];
      if (data.updatedAt) {
        document.getElementById("lastUpdated").textContent = "Update stok: " + data.updatedAt;
      }
      injectCatalogSchema(allProducts);
      applyFilter();
      checkUrlQuery();
    } catch (err) {
      document.getElementById("productGrid").innerHTML =
        "<p>Gagal memuat catalog.json. Pastikan file sudah tersedia di repositori.</p>";
    }

    document.getElementById("searchInput").addEventListener("input", applyFilter);
    document.getElementById("productModal").addEventListener("click", (e) => {
      if (e.target.id === "productModal") closeModal();
    });
  }

  function renderCategoryButtons() {
    const wrap = document.getElementById("catFilters");
    wrap.innerHTML = CATEGORIES.map(
      (c) => `<button class="cat-btn ${c === activeCat ? "active" : ""}" data-cat="${c}">${c}</button>`
    ).join("");

    wrap.querySelectorAll(".cat-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCat = btn.dataset.cat;
        wrap.querySelectorAll(".cat-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        applyFilter();
      });
    });
  }

  function applyFilter() {
    const q = document.getElementById("searchInput").value.trim().toLowerCase();
    const filtered = allProducts.filter((p) => {
      const matchCat = activeCat === "SEMUA" || (p.category || "").toUpperCase().includes(activeCat);
      const matchText =
        !q ||
        (p.title || "").toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.fabric || "").toLowerCase().includes(q);
      return matchCat && matchText;
    });

    document.getElementById("productCount").textContent = `Menampilkan ${filtered.length} produk SAMASE`;
    renderGrid(filtered);
  }

  function renderGrid(items) {
    const grid = document.getElementById("productGrid");
    if (!items.length) {
      grid.innerHTML = "<p>Produk tidak ditemukan untuk pencarian tersebut.</p>";
      return;
    }

    grid.innerHTML = items
      .map((p, idx) => {
        const isReady = Number(p.totalStock) > 0;
        return `
        <article class="card">
          <img class="card-img" src="${p.image}" alt="${p.title}" loading="lazy" onclick="window.openProductModal('${p.sku || idx}')" />
          <div class="card-body">
            <div class="badge-row">
              <span class="badge-cat">${p.category || "SAMASE"}</span>
              <span class="badge-stock ${isReady ? "" : "out"}">${isReady ? "Stok: " + p.totalStock : "Habis"}</span>
            </div>
            <h2 class="card-title" onclick="window.openProductModal('${p.sku || idx}')">${p.title}</h2>
            <div class="card-price">${formatRupiah(p.price)}</div>
            <div class="card-variants">${p.variantsSummary || "Cek varian warna & ukuran"}</div>
            <div class="btn-group">
              ${p.shopeeUrl ? `<a class="btn btn-shopee" href="${p.shopeeUrl}" target="_blank" rel="noopener">Beli di Shopee</a>` : ""}
              ${p.tokopediaUrl ? `<a class="btn btn-toped" href="${p.tokopediaUrl}" target="_blank" rel="noopener">Beli di Tokopedia</a>` : ""}
              ${p.lazadaUrl ? `<a class="btn btn-lazada" href="${p.lazadaUrl}" target="_blank" rel="noopener">Beli di Lazada</a>` : ""}
              <button class="btn btn-detail" onclick="window.openProductModal('${p.sku || idx}')">Detail & Spesifikasi</button>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  window.openProductModal = function (skuOrIdx) {
    const p = allProducts.find((item, i) => (item.sku || String(i)) === String(skuOrIdx));
    if (!p) return;

    // Update URL & SEO Meta secara dinamis saat produk dibuka
    const url = new URL(window.location);
    if (p.sku) {
      url.searchParams.set("sku", p.sku);
      window.history.replaceState({}, "", url);
    }
    document.title = `${p.title} - Shabeer Store`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && p.metaSnippet) metaDesc.setAttribute("content", p.metaSnippet);

    // Suntikkan Schema.org Product tunggal untuk Google Rich Snippets
    injectSingleProductSchema(p);

    const modal = document.getElementById("productModal");
    const box = document.getElementById("modalContent");
    box.innerHTML = `
      <button class="modal-close" onclick="window.closeProductModal()">✕</button>
      <div class="modal-grid">
        <div>
          <img src="${p.image}" alt="${p.title}" style="width:100%;border-radius:8px;border:1px solid #e2e8f0;" />
        </div>
        <div>
          <span class="badge-cat">${p.category || "SAMASE"}</span>
          <h2 style="font-size:1.15rem;margin:8px 0;">${p.title}</h2>
          <div class="card-price" style="font-size:1.3rem;">${formatRupiah(p.price)}</div>
          <p style="font-size:0.85rem;color:#475569;margin-bottom:8px;"><strong>Varian & Stok:</strong> ${p.variantsSummary || "-"}</p>
          <div class="btn-group">
            ${p.shopeeUrl ? `<a class="btn btn-shopee" href="${p.shopeeUrl}" target="_blank" rel="noopener">Checkout via Shopee (Shabeer Store)</a>` : ""}
            ${p.tokopediaUrl ? `<a class="btn btn-toped" href="${p.tokopediaUrl}" target="_blank" rel="noopener">Checkout via Tokopedia</a>` : ""}
            ${p.lazadaUrl ? `<a class="btn btn-lazada" href="${p.lazadaUrl}" target="_blank" rel="noopener">Checkout via Lazada</a>` : ""}
          </div>
          <div class="modal-desc">${p.description || p.metaSnippet || ""}</div>
        </div>
      </div>
    `;
    modal.classList.add("open");
  };

  window.closeProductModal = function () {
    document.getElementById("productModal").classList.remove("open");
    const url = new URL(window.location);
    url.searchParams.delete("sku");
    window.history.replaceState({}, "", url);
  };

  function checkUrlQuery() {
    const params = new URLSearchParams(window.location.search);
    const sku = params.get("sku");
    if (sku) window.openProductModal(sku);
  }

  function injectCatalogSchema(products) {
    const schema = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "Katalog Busana Muslim Pria SAMASE - Shabeer Store",
      "itemListElement": products.slice(0, 50).map((p, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "url": `${window.location.origin}${window.location.pathname}?sku=${encodeURIComponent(p.sku || index)}`,
        "name": p.title
      }))
    };
    document.getElementById("dynamic-schema").textContent = JSON.stringify(schema);
  }

  function injectSingleProductSchema(p) {
    const schema = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": p.title,
      "image": [p.image],
      "description": p.metaSnippet || p.description || p.title,
      "sku": p.sku || "",
      "brand": { "@type": "Brand", "name": "SAMASE" },
      "offers": {
        "@type": "Offer",
        "url": p.shopeeUrl || window.location.href,
        "priceCurrency": "IDR",
        "price": p.price || 0,
        "availability": Number(p.totalStock) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "seller": { "@type": "Organization", "name": "Shabeer Store" }
      }
    };
    document.getElementById("dynamic-schema").textContent = JSON.stringify(schema);
  }

  init();
})();
