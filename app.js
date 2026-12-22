(function () {
  const CATEGORIES = ["SEMUA", "KEMKO", "KURTA", "JUBBA", "SIRWAL", "POLO", "PECI"];
  const BATCH_SIZE = 16; // Memuat 16 produk per tahap agar ringan di HP maupun PC

  const SIZE_TABLES = {
    KEMKO: [
      { size: "S", ld: "52 cm", pb: "72 cm" },
      { size: "M", ld: "54 cm", pb: "74 cm" },
      { size: "L", ld: "56 cm", pb: "76 cm" },
      { size: "XL", ld: "58 cm", pb: "78 cm" }
    ],
    KURTA: [
      { size: "S", ld: "53 cm", pb: "80 cm" },
      { size: "M", ld: "55 cm", pb: "82 cm" },
      { size: "L", ld: "57 cm", pb: "84 cm" },
      { size: "XL", ld: "59 cm", pb: "86 cm" }
    ],
    JUBBA: [
      { size: "S", ld: "54 cm", pb: "130 cm" },
      { size: "M", ld: "56 cm", pb: "133 cm" },
      { size: "L", ld: "58 cm", pb: "136 cm" },
      { size: "XL", ld: "60 cm", pb: "139 cm" },
      { size: "3XL–5XL", ld: "Big Size", pb: "Seri Khusus" }
    ],
    SIRWAL: [
      { size: "S", ld: "Pinggang Karet", pb: "84 cm" },
      { size: "M", ld: "Pinggang Karet", pb: "86 cm" },
      { size: "L", ld: "Pinggang Karet", pb: "88 cm" },
      { size: "XL", ld: "Pinggang Karet", pb: "90 cm" }
    ],
    POLO: [
      { size: "S", ld: "50 cm", pb: "70 cm" },
      { size: "M", ld: "52 cm", pb: "72 cm" },
      { size: "L", ld: "54 cm", pb: "74 cm" },
      { size: "XL", ld: "56 cm", pb: "76 cm" }
    ],
    PECI: [
      { size: "All Size", ld: "Rajut Elastis", pb: "Dewasa" }
    ]
  };

  const FALLBACK_IMG = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0f3d2e"/><text x="50%" y="46%" fill="#fef3c7" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle">SHABEER STORE</text><text x="50%" y="55%" fill="#cbd5e1" font-family="sans-serif" font-size="14" text-anchor="middle">SAMASE LIMITED EDITION</text></svg>'
  );

  let activeProducts = [];
  let archivedProducts = [];
  let filteredProducts = [];
  let renderedCount = 0;
  let activeCat = "SEMUA";
  let scrollObserver = null;

  const formatRupiah = (num) => (!num ? "Cek Harga" : "Rp" + Number(num).toLocaleString("id-ID"));

  function cleanColorDisplay(raw) {
    if (!raw) return "";
    return raw
      .split(",")
      .map((s) => s.replace(/\s*\([^)]*\)/g, "").trim())
      .filter((s) => s && !/lompat ke konten|skip to|search|share|log\s*in/i.test(s))
      .join(", ");
  }

  function getSafeSku(p, fallback) {
    return String((p && p.sku) || fallback).replace(/[^a-zA-Z0-9_-]/g, "");
  }

  function buildSizeTableHtml(catKey) {
    const rows = SIZE_TABLES[catKey];
    if (!rows) {
      return `<div class="size-box"><strong>📏 Panduan Ukuran</strong>Tersedia ukuran standar dewasa S, M, L, XL (cek detail varian pada halaman checkout).</div>`;
    }
    const isSirwal = catKey === "SIRWAL";
    const isPeci = catKey === "PECI";
    const col2 = isPeci ? "Bahan" : isSirwal ? "Lingkar Pinggang" : "Lebar Dada (LD)";
    const col3 = isPeci ? "Kategori" : isSirwal ? "Panjang Celana" : "Panjang Badan (PB)";

    return `
      <div class="size-box" style="padding:10px 12px;">
        <strong style="margin-bottom:6px;">📏 Panduan Ukuran ${catKey} SAMASE</strong>
        <table style="width:100%;border-collapse:collapse;font-size:0.79rem;background:#fff;border-radius:6px;overflow:hidden;">
          <thead>
            <tr style="background:#fef3c7;color:#78350f;text-align:left;">
              <th style="padding:5px 8px;border:1px solid #fde68a;">Size</th>
              <th style="padding:5px 8px;border:1px solid #fde68a;">${col2}</th>
              <th style="padding:5px 8px;border:1px solid #fde68a;">${col3}</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td style="padding:4px 8px;border:1px solid #fde68a;font-weight:700;">${r.size}</td>
                <td style="padding:4px 8px;border:1px solid #fde68a;">${r.ld}</td>
                <td style="padding:4px 8px;border:1px solid #fde68a;">${r.pb}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  async function init() {
    renderCategoryButtons();
    setupBackToTop();
    setupInfiniteScroll();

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
    document.getElementById("loadMoreBtn").addEventListener("click", renderNextBatch);
    document.getElementById("productModal").addEventListener("click", (e) => {
      if (e.target.id === "productModal") window.closeProductModal();
    });
  }

  function setupBackToTop() {
    const btn = document.getElementById("backToTopBtn");
    window.addEventListener("scroll", () => {
      if (window.scrollY > 320) {
        btn.classList.add("show");
      } else {
        btn.classList.remove("show");
      }
    }, { passive: true });

    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function setupInfiniteScroll() {
    const wrap = document.getElementById("loadMoreWrap");
    if (!("IntersectionObserver" in window)) return;
    scrollObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && renderedCount < filteredProducts.length) {
        renderNextBatch();
      }
    }, { rootMargin: "250px" });
    scrollObserver.observe(wrap);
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
        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        applyFilter();
      });
    });
  }

  function applyFilter() {
    const q = document.getElementById("searchInput").value.trim().toLowerCase();
    const pool = q ? [...activeProducts, ...archivedProducts] : activeProducts;

    filteredProducts = pool.filter((p) => {
      const matchCat = activeCat === "SEMUA" || (p.category || "").toUpperCase().includes(activeCat);
      const searchBlob = [
        p.title,
        p.sku,
        p.fabric,
        cleanColorDisplay(p.colorsEnglish),
        cleanColorDisplay(p.colorsBilingual),
        p.sizesText,
        p.variantsSummary
      ].filter(Boolean).join(" ").toLowerCase();
      const matchText = !q || searchBlob.includes(q);
      return matchCat && matchText;
    });

    const labelMode = q ? "hasil pencarian (termasuk arsip)" : "koleksi aktif ready stock";
    document.getElementById("productCount").textContent = `Menampilkan ${filteredProducts.length} ${labelMode}`;

    const grid = document.getElementById("productGrid");
    grid.innerHTML = "";
    renderedCount = 0;

    if (!filteredProducts.length) {
      grid.innerHTML = "<p style='grid-column:1/-1;'>Produk tidak ditemukan untuk kata kunci tersebut. Coba cari warna atau kategori lain.</p>";
      document.getElementById("loadMoreWrap").style.display = "none";
      return;
    }

    renderNextBatch();
  }

  function createCardHtml(p, idx) {
    const stockNum = Number(p.totalStock) || 0;
    const isReady = !p.isArchived && stockNum > 0;
    const safeImg = p.image || FALLBACK_IMG;
    const safeSku = getSafeSku(p, idx);
    const displayColors = cleanColorDisplay(p.colorsEnglish || p.colorsBilingual);
    const varInfo = displayColors || p.sizesText
      ? `${displayColors ? "Warna Tersedia : " + displayColors : ""}${displayColors && p.sizesText ? " • " : ""}${p.sizesText ? "Size Tersedia : " + p.sizesText : ""}`
      : "Cek ukuran & warna di marketplace";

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
          <a class="btn btn-detail" href="produk/${encodeURIComponent(safeSku)}.html">Detail & Panduan Ukuran</a>
        </div>
      </div>
    </article>`;
  }

  function renderNextBatch() {
    const grid = document.getElementById("productGrid");
    const nextSlice = filteredProducts.slice(renderedCount, renderedCount + BATCH_SIZE);
    if (!nextSlice.length) return;

    const htmlChunk = nextSlice.map((p, i) => createCardHtml(p, renderedCount + i)).join("");
    grid.insertAdjacentHTML("beforeend", htmlChunk);
    renderedCount += nextSlice.length;

    const loadWrap = document.getElementById("loadMoreWrap");
    if (renderedCount < filteredProducts.length) {
      loadWrap.style.display = "block";
      document.getElementById("loadMoreBtn").textContent = `Tampilkan Produk Berikutnya (${renderedCount}/${filteredProducts.length})`;
    } else {
      loadWrap.style.display = "none";
    }
  }

  window.filterCategory = function (cat) {
    window.closeProductModal();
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
    const sizeTableHtml = buildSizeTableHtml(catKey);
    const safeImg = p.image || FALLBACK_IMG;
    const safeSku = getSafeSku(p, skuOrIdx);
    const displayColors = cleanColorDisplay(p.colorsEnglish || p.colorsBilingual);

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
          ${displayColors ? `<p style="font-size:0.84rem;margin-bottom:4px;"><strong>Pilihan Warna:</strong> ${displayColors}</p>` : ""}
          ${p.sizesText ? `<p style="font-size:0.84rem;margin-bottom:10px;"><strong>Size Tersedia:</strong> ${p.sizesText}</p>` : ""}
          ${sizeTableHtml}
          <div class="btn-group">
            ${isReady && p.shopeeUrl ? `<a class="btn btn-shopee" href="${p.shopeeUrl}" target="_blank" rel="noopener">Checkout via Shopee (Shabeer Store)</a>` : ""}
            ${isReady && p.tokopediaUrl ? `<a class="btn btn-toped" href="${p.tokopediaUrl}" target="_blank" rel="noopener">Checkout via Tokopedia</a>` : ""}
            ${isReady && p.lazadaUrl ? `<a class="btn btn-lazada" href="${p.lazadaUrl}" target="_blank" rel="noopener">Checkout via Lazada</a>` : ""}
            ${!isReady ? `<button class="btn btn-shopee" onclick="window.filterCategory('${p.category || "SEMUA"}')">Lihat Koleksi ${p.category || "SAMASE"} Ready Stock ➔</button>` : ""}
            <a class="btn btn-detail" href="produk/${encodeURIComponent(safeSku)}.html">Buka Halaman Lengkap Produk ↗</a>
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
    const baseUrl = `${window.location.origin}${window.location.pathname.replace(/index\.html$/, "")}`;
    const schema = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": "Katalog Busana Muslim Pria SAMASE - Shabeer Store",
      "itemListElement": products.slice(0, 50).map((p, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "url": `${baseUrl}produk/${encodeURIComponent(getSafeSku(p, index))}.html`,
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
      "color": cleanColorDisplay(p.colorsEnglish || p.colorsBilingual),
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
