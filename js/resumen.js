// Resumen del verano ("UDA 2026 en cifras"): una postal pensada para
// hacerle una captura y mandarla al grupo. Todo se calcula al vuelo a
// partir de data/photos.json + countries.js, sin nada precalculado.

Vault.run(async function () {
  const wrap = document.getElementById("summary-wrap");

  const word = (n, sing, plur = sing + "s") => (n === 1 ? sing : plur);
  const plural = (n, sing, plur = sing + "s") => `${n} ${word(n, sing, plur)}`;

  let stats;
  try {
    stats = await loadSummaryStats();
  } catch {
    stats = null;
  }

  if (!stats || stats.totalPhotos === 0) {
    wrap.innerHTML = `
      <p class="gallery-error">
        Todavía no hay datos para el resumen.<br>
        Sube alguna foto o espera a que termine el despliegue de la web.
      </p>`;
    return;
  }

  const rangeLine =
    stats.minDate && stats.maxDate
      ? `Del ${formatDateEs(stats.minDate)} al ${formatDateEs(stats.maxDate)}` +
        (stats.daySpan ? ` — ${plural(stats.daySpan, "día de aventuras", "días de aventuras")}` : "")
      : "";

  const tiles = [
    { n: stats.totalPhotos, label: word(stats.totalPhotos, "foto") },
    { n: stats.totalAlbums, label: word(stats.totalAlbums, "plan", "planes") },
    stats.notas > 0 ? { n: stats.notas, label: word(stats.notas, "recuerdo anotado", "recuerdos anotados") } : null,
  ].filter(Boolean);

  const highlights = [];
  if (stats.topAlbum?.country) {
    const c = stats.topAlbum.country;
    highlights.push(
      `🏆 El más fotografiado: <strong>${escapeHtml(c.nombre)}</strong> ${escapeHtml(c.bandera || "")} — ${plural(stats.topAlbum.count, "foto")}`
    );
  }
  if (stats.busiestDay) {
    highlights.push(
      `🔥 El día más intenso: <strong>${formatDateEs(stats.busiestDay.date)}</strong> — ${plural(stats.busiestDay.count, "foto")}`
    );
  }
  if (stats.leastAlbum && stats.leastAlbum.id !== stats.topAlbum?.id && stats.leastAlbum.country) {
    const c = stats.leastAlbum.country;
    highlights.push(
      `🤏 El más discreto: <strong>${escapeHtml(c.nombre)}</strong> ${escapeHtml(c.bandera || "")} — ${plural(stats.leastAlbum.count, "foto")}`
    );
  }
  if (stats.longestGap) {
    highlights.push(
      `😴 El hueco más largo sin plan: ${plural(stats.longestGap.days, "día", "días")}, entre <strong>${escapeHtml(stats.longestGap.from.nombre)}</strong> y <strong>${escapeHtml(stats.longestGap.to.nombre)}</strong> — se os echaba de menos`
    );
  }

  const quoteBlock = stats.quote
    ? `
      <div class="summary-quote">
        <p class="summary-quote-text">&ldquo;${escapeHtml(stats.quote.nota)}&rdquo;</p>
        <p class="summary-quote-source">— ${escapeHtml(stats.quote.nombre)} ${escapeHtml(stats.quote.bandera || "")}</p>
      </div>`
    : "";

  wrap.innerHTML = `
    <section class="summary-card">
      <span class="wordmark">Ahaztezina</span>
      <h1 class="summary-title">UDA 2026<br>en cifras</h1>
      ${rangeLine ? `<p class="summary-range">${rangeLine}</p>` : ""}

      <div class="summary-grid">
        ${tiles
          .map((t) => `<div class="stat-tile"><span class="stat-number">${t.n}</span><span class="stat-label">${t.label}</span></div>`)
          .join("")}
      </div>

      ${highlights.map((h) => `<p class="summary-highlight">${h}</p>`).join("")}

      ${quoteBlock}

      <p class="summary-signoff">Ahaztezina — ez zaitut ahaztuko.</p>
    </section>

    <div class="summary-actions">
      <button class="stamp-btn" id="share-btn" type="button">📤 Compartir</button>
    </div>
  `;

  const shareBtn = document.getElementById("share-btn");
  shareBtn.addEventListener("click", async () => {
    const shareData = {
      title: "UDA 2026 en cifras",
      text: "Nuestro resumen del verano 🌞",
      url: location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        /* el usuario canceló el panel de compartir */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(shareData.url);
      shareBtn.textContent = "✅ Enlace copiado";
      setTimeout(() => (shareBtn.textContent = "📤 Compartir"), 2000);
    } catch {
      shareBtn.textContent = "No se pudo copiar";
    }
  });
});
