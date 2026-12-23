// Capa de datos del sitio.
//
// Lee UNA sola vez el catálogo cifrado data/catalog.enc (lo genera el build
// y solo se descifra con la contraseña, ver js/vault.js). Con eso el corcho
// y todos los álbumes funcionan sin ninguna llamada a la API de GitHub.
// Las rutas del catálogo apuntan a ficheros cifrados (b/xxxx.bin) que se
// muestran con Vault.blobUrl().

let _catalogPromise = null;

function loadCatalog() {
  if (!_catalogPromise) {
    _catalogPromise = Vault.fetchJSON("data/catalog.enc").catch(() => null);
  }
  return _catalogPromise;
}

async function getAlbumFromCatalog(id) {
  const cat = await loadCatalog();
  if (!cat || !cat.albums) return null;
  return cat.albums[id] || { entries: [], count: 0, cover: null };
}

// Lista normalizada de un álbum: [{ type, url, thumb, w, h, caption }]
// url  -> versión grande (visor)
// thumb -> miniatura (grid / portada)
async function fetchPhotoList(countryId) {
  const album = await getAlbumFromCatalog(countryId);
  if (!album) throw new Error("catálogo no disponible");
  return album.entries.map((e) =>
    e.type === "video"
      ? { type: "video", url: e.src, thumb: e.poster || null, poster: e.poster || null, caption: e.caption || "" }
      : { type: "photo", url: e.large, thumb: e.thumb, w: e.w, h: e.h, caption: e.caption || "" }
  );
}

// Portada de un imán (primera foto del álbum).
async function fetchAlbumCover(countryId) {
  const album = await getAlbumFromCatalog(countryId);
  return album ? album.cover : null;
}

// Número de fotos de un álbum, si el catálogo está disponible (para el
// contador del billete). Devuelve null si no se sabe sin cargar todo.
async function fetchAlbumCount(countryId) {
  const album = await getAlbumFromCatalog(countryId);
  return album ? album.count : null;
}

// Elige una foto al azar de cualquier álbum, para el botón "Sorpréndeme".
// El índice devuelto es el índice dentro de las FOTOS de ese álbum (sin
// contar vídeos) — el mismo criterio que usa el visor en album.js — para
// poder enlazar directo con album.html?id=<id>&open=<indice>.
async function pickRandomMemory() {
  const cat = await loadCatalog();
  if (!cat || !cat.albums) return null;

  const pool = [];
  for (const [albumId, album] of Object.entries(cat.albums)) {
    let photoIndex = 0;
    for (const entry of album.entries || []) {
      if (entry.type !== "video") {
        pool.push({ albumId, index: photoIndex });
        photoIndex++;
      }
    }
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Meses en euskera tal como aparecen en countries.js (fecha libre).
// Solo cubre el vocabulario realmente usado — si no reconoce el texto,
// esa fecha simplemente no cuenta para el rango (no rompe nada).
const BASQUE_MONTHS = {
  urtarrilak: 1, otsailak: 2, martxoak: 3, apirilak: 4, maiatzak: 5,
  ekainak: 6, uztailak: 7, abuztuak: 8, abustuak: 8, irailak: 9,
  urriak: 10, azaroak: 11, abenduak: 12,
};

// "Uztailak 23" -> {23 jul}. "Irailak 1-5" -> {1 sep, 5 sep}.
// "Uzt-Abst 30-2" -> {30 jul, 2 ago} (cruza de mes, caso especial).
function parseFechaRange(fecha, year) {
  if (!fecha) return null;
  const cross = fecha.match(/^Uzt-Abst\s+(\d{1,2})-(\d{1,2})$/i);
  if (cross) {
    return { start: new Date(year, 6, +cross[1]), end: new Date(year, 7, +cross[2]) };
  }
  const m = fecha.match(/^([A-Za-zÀ-ÿ]+)\s+(\d{1,2})(?:-(\d{1,2}))?$/);
  if (!m) return null;
  const month = BASQUE_MONTHS[m[1].toLowerCase()];
  if (!month) return null;
  const start = new Date(year, month - 1, +m[2]);
  const end = m[3] ? new Date(year, month - 1, +m[3]) : start;
  return { start, end };
}

// Estadísticas para el resumen del verano (resumen.html). Todo se calcula
// a partir del mismo catálogo, sin peticiones extra.
//
// El rango de fechas ("del X al Y") sale de la fecha de cada plan en
// countries.js, no del EXIF de las fotos: muchas llegan reenviadas por
// WhatsApp, que reescribe la fecha EXIF a "cuándo se reenvió" y no a
// cuándo se hizo la foto — así que no es fiable para esto. El "día más
// intenso" sí usa EXIF, porque ahí un dato suelto mal fechado no cambia
// el resultado (nunca gana a un día real con muchas fotos).
async function loadSummaryStats(year = 2026) {
  const cat = await loadCatalog();
  if (!cat || !cat.albums) return null;

  let totalPhotos = 0;
  let notas = 0;
  const dateCounts = {}; // "YYYY-MM-DD" -> nº fotos ese día
  let minDate = null;
  let maxDate = null;
  let topAlbum = null; // { id, count }
  let leastAlbum = null;
  const timeline = []; // planes con fecha reconocida, para calcular huecos
  const notedCountries = [];

  for (const country of Array.isArray(COUNTRIES) ? COUNTRIES : []) {
    if (country.nota && country.nota.trim()) {
      notas++;
      notedCountries.push(country);
    }
    const range = parseFechaRange(country.fecha, year);
    if (range) {
      if (!minDate || range.start < minDate) minDate = range.start;
      if (!maxDate || range.end > maxDate) maxDate = range.end;
      timeline.push({ country, start: range.start, end: range.end });
    }
  }

  timeline.sort((a, b) => a.start - b.start);
  let longestGap = null; // { days, from: country, to: country }
  for (let i = 1; i < timeline.length; i++) {
    const days = Math.round((timeline[i].start - timeline[i - 1].end) / 86400000);
    if (days > 0 && (!longestGap || days > longestGap.days)) {
      longestGap = { days, from: timeline[i - 1].country, to: timeline[i].country };
    }
  }

  const quote =
    notedCountries.length > 0
      ? notedCountries[Math.floor(Math.random() * notedCountries.length)]
      : null;

  for (const [albumId, album] of Object.entries(cat.albums)) {
    const count = album.count || 0;
    totalPhotos += count;
    if (count > 0) {
      if (!topAlbum || count > topAlbum.count) topAlbum = { id: albumId, count };
      if (!leastAlbum || count < leastAlbum.count) leastAlbum = { id: albumId, count };
    }
    for (const entry of album.entries || []) {
      if (entry.type === "video" || !entry.date) continue;
      const key = entry.date.slice(0, 10);
      dateCounts[key] = (dateCounts[key] || 0) + 1;
    }
  }

  let busiestDay = null; // { date: Date, count }
  for (const [key, count] of Object.entries(dateCounts)) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date: new Date(key), count };
  }

  const findCountry = (id) => (Array.isArray(COUNTRIES) ? COUNTRIES.find((c) => c.id === id) : null);
  const daySpan = minDate && maxDate ? Math.round((maxDate - minDate) / 86400000) + 1 : null;

  return {
    totalPhotos,
    totalAlbums: Object.keys(cat.albums).length,
    notas,
    minDate,
    maxDate,
    daySpan,
    busiestDay,
    topAlbum: topAlbum ? { ...topAlbum, country: findCountry(topAlbum.id) } : null,
    leastAlbum: leastAlbum ? { ...leastAlbum, country: findCountry(leastAlbum.id) } : null,
    longestGap,
    quote,
  };
}

function formatDateEs(date) {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(date);
}

// Escapa texto que se vaya a inyectar como HTML (nombres de archivo,
// notas...). Evita que una comilla o un < rompan el maquetado.
function escapeHtml(str) {
  return String(str ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}
