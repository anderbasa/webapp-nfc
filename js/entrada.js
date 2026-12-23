// La entrada en 3D de la portada: se llega por mar, se entra en la cocina y las portadas
// de los álbumes se van pegando en la nevera. Sale una vez por dispositivo (luego, con el
// botón «Ver la entrada») y nunca antes de la contraseña: hasta entonces no hay ni una foto.
// Solo está en index.html: los imanes abren album.html directamente, sin pasar por aquí.
// Si el 3D falla, tarda o no hay conexión, se quita sola y queda el corcho de siempre.

(() => {
  const LS_KEY = "entrada-vista-v1";
  const MAX_FOTOS = 12;
  const seen = () => {
    try {
      return localStorage.getItem(LS_KEY) === "1";
    } catch {
      return true; // sin memoria saldría siempre: mejor nunca
    }
  };
  const markSeen = () => {
    try {
      localStorage.setItem(LS_KEY, "1");
    } catch {
      /* sin localStorage */
    }
  };

  const HTML = `
    <div class="e-stage" data-e="stage" aria-hidden="true"><canvas data-e="c"></canvas></div>
    <div class="e-veil" data-e="veil"></div>
    <div class="e-loading" aria-hidden="true">UDA 2026</div>
    <button class="e-ui e-skip" data-e="skip" type="button">Saltar</button>
    <div class="e-ui e-go off" data-e="go">
      <button type="button" data-e="ride">Entrar a puerto
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 15.5v-13M3.5 8 9 2.5 14.5 8"/></svg>
      </button>
      <span>o desliza a tu ritmo</span>
    </div>
    <p class="e-ui e-cap off" data-e="cap" aria-live="polite"></p>
    <nav class="e-ui e-line off" data-e="line" aria-label="Paradas del recorrido"><i></i></nav>
    <section class="e-ui e-panel off" data-e="panel" aria-label="Abrir UDA 2026">
      <p class="over">Ahaztezina</p>
      <h2 class="e-h1">UDA 2026</h2>
      <p class="txt">Gure oroitzapenen bilduma. Elige un imán y vuelve a ese día.</p>
      <button class="e-enter" data-e="enter" type="button">Abrir el álbum</button>
      <div class="e-foot"><button type="button" data-e="again">Volver al mar</button></div>
    </section>
    <div class="e-track"></div>`;

  // Las letras de los carteles vienen de Google Fonts, que se carga sin bloquear la página
  function fontsReady() {
    const link = document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com"]');
    if (!link) return Promise.resolve();
    const loaded = link.sheet
      ? Promise.resolve()
      : new Promise((res) => ["load", "error"].forEach((t) => link.addEventListener(t, res, { once: true })));
    return Promise.race([loaded, new Promise((res) => setTimeout(res, 2500))]).then(() => (link.media = "all"));
  }

  // Una promesa por imán: { img, nombre }, o null si esa portada no se puede abrir
  async function loadPhotos() {
    const cat = await loadCatalog();
    return COUNTRIES.filter((c) => cat?.albums?.[c.id]?.cover)
      .slice(0, MAX_FOTOS)
      .map(async (c) => {
        try {
          const img = new Image();
          img.src = await Vault.blobUrl(cat.albums[c.id].cover, "image/webp");
          await img.decode();
          return { img, nombre: c.nombre };
        } catch {
          return null;
        }
      });
  }

  let current = null;
  function open() {
    if (current) return;
    const ctl = new AbortController();
    const el = document.createElement("div");
    el.className = "entrada";
    el.tabIndex = -1;
    el.innerHTML = HTML;
    const behind = document.querySelectorAll(".site-header, .board");
    behind.forEach((n) => (n.inert = true));
    document.documentElement.classList.add("con-entrada");
    document.body.appendChild(el);
    current = el;
    const part = (name) => el.querySelector(`[data-e="${name}"]`);

    function close() {
      if (current !== el) return;
      current = null;
      behind.forEach((n) => (n.inert = false));
      document.documentElement.classList.remove("con-entrada");
      el.classList.add("is-leaving");
      setTimeout(() => {
        ctl.abort(); // suelta la memoria gráfica
        el.remove();
      }, 450);
    }

    const leave = () => {
      markSeen();
      close();
    };
    part("enter").addEventListener("click", leave);
    part("skip").onclick = leave; // hasta que carga el 3D; después lleva al final del paseo

    const code = import("./entrada/escena.js"); // se adelanta mientras se escribe la contraseña
    code.catch(() => {});
    Vault.ready
      .then(async () => {
        const late = setTimeout(close, 12000);
        try {
          const [m, fotos] = await Promise.all([code, loadPhotos(), fontsReady()]);
          if (current !== el) return;
          if (!fotos.length) return close();
          el.focus({ preventScroll: true });
          await m.mountEntrada(el, { fotos, signal: ctl.signal, scroller: el });
        } finally {
          clearTimeout(late);
        }
      })
      .catch((err) => {
        console.warn("Entrada sin 3D:", err);
        close();
      });
  }

  if (!seen()) open();
  document.getElementById("entrada-btn")?.addEventListener("click", open);
})();
