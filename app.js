(function () {
  const CATEGORIES = ["SEMUA", "KEMKO", "KURTA", "JUBBA", "SIRWAL", "POLO", "PECI"];
  const SIZE_GUIDES = {
    KEMKO: "Panduan Ukuran Kemko SAMASE: S (LD 52cm, PB 72cm) | M (LD 54cm, PB 74cm) | L (LD 56cm, PB 76cm) | XL (LD 58cm, PB 78cm).",
    KURTA: "Panduan Ukuran Kurta SAMASE: S (LD 53cm, PB 80cm) | M (LD 55cm, PB 82cm) | L (LD 57cm, PB 84cm) | XL (LD 59cm, PB 86cm).",
    JUBBA: "Panduan Ukuran Jubba SAMASE: S (LD 54cm, PB 130cm) | M (LD 56cm, PB 133cm) | L (LD 58cm, PB 136cm) | XL (LD 60cm, PB 139cm) | Big Size 3XL–5XL tersedia pada seri khusus.",
    SIRWAL: "Panduan Ukuran Sirwal SAMASE: S (Panjang 84cm) | M (Panjang 86cm) | L (Panjang 88cm) | XL (Panjang 90cm) — Pinggang karet fleksibel.",
    POLO: "Panduan Ukuran Polo Shirt SAMASE: S (LD 50cm, PB 70cm) | M (LD 52cm, PB 72cm) | L (LD 54cm, PB 74cm) | XL (LD 56cm, PB 76cm).",
    PECI: "Ukuran Peci Rajut SAMASE: All Size Dewasa (bahan rajut elastis menyesuaikan lingkar kepala)."
  };

  const FALLBACK_IMG = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0f3d2e"/><text x="50%" y="46%" fill="#fef3c7" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle">SHABEER STORE</text><text x="50%" y="55%" fill="#cbd5e1" font-family="sans-serif" font-size="14" text-anchor="middle">SAMASE LIMITED EDITION</text></svg>'
  );

  let activeProducts = [];
  let archivedProducts = [];
  let activeCat = "SEMUA";

  const formatRupiah = (num) => (!num ? "Cek Harga" : "Rp" + Number(num).toLocaleString("id-ID"));

  async function init() {
    renderCategoryButtons();
    try {
      const [catRes, archRes] = await Promise.all([
        fetch("catalog.json?v=" + Date.now()),
        fetch("archive.json?v=" + Date.now()).catch(() => null)
      ]);
      const catData = await catRes.json();
      activeProducts = (catData.products || []).map((p) => ({ ...p, isArchived: false }));

      if (archRes && archRes.ok) {
        const archData = await archRes.json();
        archivedProducts = (archData.products || []).map((p) => ({ ...p, totalStock: 0, isArchived: true }));
      }

      if (catData.updatedAt) {
        document.getElementById("lastUpdated").textContent = "Update katalog: " + catData.updatedAt;
      }

      injectCatalogSchema(activeProducts);
      applyFilter();
      checkUrlQuery();
    } catch (err) {
      document.getElementById("productGrid").innerHTML = "<p>Gagal memuat katalog. Silakan muat ulang halaman.</p>";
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
    const pool = q ? [...activeProducts, ...archivedProducts] : activeProducts;

    const filtered = pool.filter((p) => {
      const matchCat = activeCat === "SEMUA" || (p.category || "").toUpperCase().includes(activeCat);
      const searchBlob = [
        p.title,
        p.sku,
        p.fabric,
        p.colorsBilingual,
        p.sizesText,
        p.variantsSummary
      ].filter(Boolean).join(" ").toLowerCase();
      const matchText = !q || searchBlob.includes(q);
      return matchCat && matchText;
    });

    const labelMode = q ? "hasil pencarian (termasuk arsip)" : "koleksi aktif ready stock";
    document.getElementById("productCount").textContent = `Menampilkan ${filtered.length} ${labelMode}`;
    renderGrid(filtered);
  }

  function renderGrid(items) {
    const grid = document.getElementById("productGrid");
    if (!items.length) {
      grid.innerHTML = "<p>Produk tidak ditemukan untuk kata kunci tersebut. Coba cari warna atau kategori lain.</p>";
      return;
    }

    grid.innerHTML = items
      .map((p, idx) => {
        const stockNum = Number(p.totalStock) || 0;
        const isReady = !p.isArchived && stockNum > 0;
        const safeImg = p.image || FALLBACK_IMG;
        const varInfo = p.colorsBilingual || p.sizesText
          ? `${p.colorsBilingual ? "Warna: " + p.colorsBilingual : ""}${p.colorsBilingual && p.sizesText ? " • " : ""}${p.sizesText ? "Size: " + p.sizesText : ""}`
          : (p.variantsSummary || "Cek ukuran & warna di marketplace");

        return `
        <article class="card">
          <div class="img-wrap" onclick="window.openProductModal('${p.sku || idx}')">
            <img class="card-img" src="${safeImg}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${p.title}" loading="lazy" />
            ${p.sku ? `<span class="sku-tag">Kode: ${p.sku}</span>` : ""}
            ${!isReady ? `<div class="sold-overlay">Stok Habis</div>` : ""}
          </div>
          <div class="card-body">
            <div class="badge-row">
              <span class="badge-cat">${p.category || "SAMASE"}</span>
              <span class="badge-stock ${isReady ? "" : "out"}">${isReady ? "Stok: " + stockNum + " pcs" : "Habis"}</span>
            </div>
            <h2 class="card-title" onclick="window.openProductModal('${p.sku || idx}')">${p.title}</h2>
            <div class="card-price">${formatRupiah(p.price)}</div>
            <div class="card-variants">${isReady ? varInfo : "Seri edisi terbatas telah habis terjual"}</div>
            <div class="btn-group">
              ${isReady && p.shopeeUrl ? `<a class="btn btn-shopee" href="${p.shopeeUrl}" target="_blank" rel="noopener">Beli di Shopee</a>` : ""}
              ${isReady && p.tokopediaUrl ? `<a class="btn btn-toped" href="${p.tokopediaUrl}" target="_blank" rel="noopener">Beli di Tokopedia</a>` : ""}
              ${isReady && p.lazadaUrl ? `<a class="btn btn-lazada" href="${p.lazadaUrl}" target="_blank" rel="noopener">Beli di Lazada</a>` : ""}
              ${!isReady ? `<button class="btn btn-shopee" onclick="window.filterCategory('${p.category || "SEMUA"}')">Lihat ${p.category || "Model"} Terbaru ➔</button>` : ""}
              <button class="btn btn-detail" onclick="window.openProductModal('${p.sku || idx}')">Detail & Panduan Ukuran</button>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  window.filterCategory = function (cat) {
    closeModal();
    document.getElementById("searchInput").value = "";
    activeCat = CATEGORIES.includes(cat) ? cat : "SEMUA";
    renderCategoryButtons();
    applyFilter();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.openProductModal = function (skuOrIdx) {
    const allPool = [...activeProducts, ...archivedProducts];
    const p = allPool.find((item, i) => (item.sku || String(i)) === String(skuOrIdx));
    if (!p) return;

    const stockNum = Number(p.totalStock) || 0;
    const isReady = !p.isArchived && stockNum > 0;
    const url = new URL(window.location);
    if (p.sku) {
      url.searchParams.set("sku", p.sku);
      window.history.replaceState({}, "", url);
    }
    document.title = `${p.title} — Shabeer Store`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && p.metaSnippet) metaDesc.setAttribute("content", p.metaSnippet);

    injectSingleProductSchema(p, isReady);

    const catKey = (p.category || "").toUpperCase();
    const sizeText = SIZE_GUIDES[catKey] || "Tersedia ukuran standar dewasa S, M, L, XL (cek detail varian di halaman checkout).";
    const safeImg = p.image || FALLBACK_IMG;

    const modal = document.getElementById("productModal");
    const box = document.getElementById("modalContent");
    box.innerHTML = `
      <button class="modal-close" onclick="window.closeProductModal()">✕</button>
      <div class="modal-grid">
        <div>
          <img src="${safeImg}" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'" alt="${p.title}" style="width:100%;border-radius:10px;border:1px solid #dfe5e2;" />
        </div>
        <div>
          <span class="badge-cat">${p.category || "SAMASE"} ${p.sku ? "• " + p.sku : ""}</span>
          <h2 style="font-size:1.18rem;margin:8px 0;line-height:1.35;">${p.title}</h2>
          <div class="card-price" style="font-size:1.35rem;">${formatRupiah(p.price)}</div>
          ${isReady ? `<p style="font-size:0.84rem;color:#15803d;font-weight:700;margin-bottom:8px;">✓ Total Stok Tersedia: ${stockNum} pcs</p>` : `<div class="archive-alert">Artikel edisi terbatas ini sudah habis terjual.</div>`}
          ${p.colorsBilingual ? `<p style="font-size:0.84rem;margin-bottom:4px;"><strong>Pilihan Warna:</strong> ${p.colorsBilingual}</p>` : ""}
          ${p.sizesText ? `<p style="font-size:0.84rem;margin-bottom:10px;"><strong>Ukuran Tersedia:</strong> ${p.sizesText}</p>` : ""}
          <div class="size-box"><strong>📏 ${sizeText}</strong></div>
          <div class="btn-group">
            ${isReady && p.shopeeUrl ? `<a class="btn btn-shopee" href="${p.shopeeUrl}" target="_blank" rel="noopener">Checkout via Shopee (Shabeer Store)</a>` : ""}
            ${isReady && p.tokopediaUrl ? `<a class="btn btn-toped" href="${p.tokopediaUrl}" target="_blank" rel="noopener">Checkout via Tokopedia</a>` : ""}
            ${isReady && p.lazadaUrl ? `<a class="btn btn-lazada" href="${p.lazadaUrl}" target="_blank" rel="noopener">Checkout via Lazada</a>` : ""}
            ${!isReady ? `<button class="btn btn-shopee" onclick="window.filterCategory('${p.category || "SEMUA"}')">Lihat Koleksi ${p.category || "SAMASE"} Ready Stock ➔</button>` : ""}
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
    const sku = new URLSearchParams(window.location.search).get("sku");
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

  function injectSingleProductSchema(p, isReady) {
    const schema = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": p.title,
      "image": [p.image || ""],
      "description": p.metaSnippet || p.description || p.title,
      "sku": p.sku || "",
      "color": p.colorsBilingual || "",
      "brand": { "@type": "Brand", "name": "SAMASE" },
      "offers": {
        "@type": "Offer",
        "url": p.shopeeUrl || window.location.href,
        "priceCurrency": "IDR",
        "price": p.price || 0,
        "availability": isReady ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "seller": { "@type": "Organization", "name": "Shabeer Store" }
      }
    };
    document.getElementById("dynamic-schema").textContent = JSON.stringify(schema);
  }

  init();
})();
