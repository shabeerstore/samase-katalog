const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://shabeerstore.github.io/samase-katalog';
const OUT_DIR = path.join(__dirname, 'produk');

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatRp = (n) => 'Rp' + (Number(n) || 0).toLocaleString('id-ID');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'));
  } catch {
    return { products: [] };
  }
}

const catalogData = readJson('catalog.json');
const archiveData = readJson('archive.json');

// Deduplikasi berdasarkan SKU (prioritas produk aktif di catalog.json)
const map = new Map();
(catalogData.products || []).forEach((p) => {
  if (p && p.sku && !map.has(p.sku)) map.set(p.sku, { ...p, isArchived: false });
});
(archiveData.products || []).forEach((p) => {
  if (p && p.sku && !map.has(p.sku)) map.set(p.sku, { ...p, isArchived: true, totalStock: 0 });
});

const allProducts = [...map.values()];
fs.mkdirSync(OUT_DIR, { recursive: true });

const isoDate = new Date().toISOString().split('T')[0];

for (const p of allProducts) {
  const safeSku = String(p.sku).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeSku) continue;

  const pageUrl = `${SITE_URL}/produk/${safeSku}.html`;
  const imgUrl = p.image && p.image.startsWith('http')
    ? p.image
    : `${SITE_URL}/${(p.image || 'favicon.png').replace(/^\/+/, '')}`;
  const metaDesc = (p.metaSnippet || `${p.title} original SAMASE di Shabeer Store.`).slice(0, 160);
  const priceNum = Number(p.price) || 0;
  const stockNum = p.isArchived ? 0 : (Number(p.totalStock) || 0);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.title,
    sku: safeSku,
    image: [imgUrl],
    description: metaDesc,
    brand: { '@type': 'Brand', name: 'SAMASE' },
    offers: {
      '@type': 'Offer',
      url: p.shopeeUrl || pageUrl,
      priceCurrency: 'IDR',
      price: priceNum,
      availability: stockNum > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: 'Shabeer Store' }
    }
  };

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)} — Shabeer Store</title>
  <meta name="description" content="${esc(metaDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${pageUrl}" />
  <meta property="og:type" content="product" />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:site_name" content="Shabeer Store" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(metaDesc)}" />
  <meta property="og:url" content="${pageUrl}" />
  <meta property="og:image" content="${esc(imgUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(metaDesc)}" />
  <meta name="twitter:image" content="${esc(imgUrl)}" />
  <link rel="icon" type="image/png" href="../favicon.png?v=2" />
  <link rel="stylesheet" href="../style.css?v=1" />
  <script type="application/ld+json">${JSON.stringify(schema)}</script>
</head>
<body>
  <div class="topbar">
    <span>✓ 100% Produk Original SAMASE</span>
    <span>✓ Shabeer Store</span>
  </div>
  <main class="container" style="max-width:860px;padding-top:20px;">
    <a href="../" style="display:inline-block;margin-bottom:14px;color:var(--primary);font-weight:700;text-decoration:none;font-size:0.88rem;">← Kembali ke Semua Katalog</a>
    <article class="modal-box" style="max-height:none;overflow:visible;">
      <div class="modal-grid">
        <div>
          <img src="${esc(imgUrl)}" alt="${esc(p.title)}" style="width:100%;border-radius:10px;aspect-ratio:1/1;object-fit:cover;background:#e8ecea;" />
        </div>
        <div>
          <div class="badge-row" style="margin-bottom:8px;">
            <span class="badge-cat">${esc(p.category || 'SAMASE')}</span>
            <span class="badge-stock ${stockNum > 0 ? '' : 'out'}">${stockNum > 0 ? `Ready Stock (${stockNum})` : 'Stok Habis / Arsip'}</span>
          </div>
          <h1 style="font-size:1.25rem;line-height:1.35;margin-bottom:8px;">${esc(p.title)}</h1>
          <div class="card-price" style="font-size:1.35rem;margin-bottom:10px;">${formatRp(priceNum)}</div>
          <div class="card-variants" style="margin-bottom:12px;">
            <strong>Kode Artikel:</strong> ${esc(safeSku)}<br/>
            ${p.colorsEnglish && !/log\s*in/i.test(p.colorsEnglish) ? `<strong>Warna:</strong> ${esc(p.colorsEnglish)}<br/>` : ''}
            ${p.sizesText ? `<strong>Ukuran:</strong> ${esc(p.sizesText)}` : ''}
          </div>
          ${p.isArchived ? `<div class="archive-alert">Produk edisi terbatas ini saat ini sudah habis/terarsip. Cek koleksi SAMASE terbaru di beranda katalog kami.</div>` : ''}
          <div class="modal-desc">${esc(p.description || metaDesc)}</div>
          <div class="btn-group">
            ${p.shopeeUrl ? `<a class="btn btn-shopee" href="${esc(p.shopeeUrl)}" target="_blank" rel="noopener">Beli di Shopee ↗</a>` : ''}
            ${p.lazadaUrl ? `<a class="btn btn-lazada" href="${esc(p.lazadaUrl)}" target="_blank" rel="noopener">Beli di Lazada ↗</a>` : ''}
            ${p.tokopediaUrl ? `<a class="btn btn-toped" href="${esc(p.tokopediaUrl)}" target="_blank" rel="noopener">Beli di Tokopedia ↗</a>` : ''}
            <a class="btn btn-detail" href="../">Lihat Produk SAMASE Lainnya</a>
          </div>
        </div>
      </div>
    </article>
  </main>
  <footer>
    <p><strong>Shabeer Store</strong> (@kemkosamase) — Busana Muslim Pria SAMASE Original</p>
  </footer>
</body>
</html>`;

  fs.writeFileSync(path.join(OUT_DIR, `${safeSku}.html`), html, 'utf8');
}

// Perbarui sitemap.xml bebas duplikat SKU
const sitemapLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  `  <url><loc>${SITE_URL}/</loc><lastmod>${isoDate}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
  ...allProducts.map((p) => {
    const safeSku = String(p.sku).replace(/[^a-zA-Z0-9_-]/g, '');
    const prio = p.isArchived ? '0.5' : '0.8';
    return `  <url><loc>${SITE_URL}/produk/${safeSku}.html</loc><lastmod>${isoDate}</lastmod><changefreq>weekly</changefreq><priority>${prio}</priority></url>`;
  }),
  '</urlset>'
].join('\n');

fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemapLines, 'utf8');
console.log(`Selesai: ${allProducts.length} halaman produk statis & sitemap.xml bebas duplikat dibuat.`);
