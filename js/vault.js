// Cámara acorazada: el sitio es público pero TODO su contenido (fotos,
// vídeos, catálogo y textos de countries.js) se publica cifrado con
// AES-256-GCM. Aquí se pide la contraseña, se deriva la clave (PBKDF2) y se
// descifra en el navegador. Sin la contraseña, lo publicado son bytes
// aleatorios.
//
//  · La primera vez se pide la contraseña; después se recuerda la clave
//    derivada en este dispositivo (localStorage), no la contraseña.
//  · Enlace mágico para compartir:  .../index.html#p=LA-CONTRASEÑA
//    (Brochi usa #k=CLAVE, la clave ya derivada, para no mover la contraseña)
//    (el "#..." nunca viaja al servidor; se borra de la barra al entrar).
//  · Vault.run(fn) ejecuta fn cuando ya está desbloqueado.

const Vault = (() => {
  const LS_KEY = "vault-key-v1";
  const te = new TextEncoder();
  const td = new TextDecoder();

  const toB64 = (u8) => btoa(String.fromCharCode(...u8));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  let aesKey = null;

  // Se adelanta la descarga de los ficheros cifrados mientras el usuario
  // escribe la contraseña: al desbloquear ya están en memoria.
  const raw = new Map();
  function getFile(path) {
    if (!raw.has(path)) {
      const p = fetch(path).then((r) => {
        if (!r.ok) throw new Error(`${path}: ${r.status}`);
        return r.arrayBuffer();
      });
      p.catch(() => raw.delete(path)); // permite reintentar si falló
      raw.set(path, p);
    }
    return raw.get(path);
  }
  const gatePromise = getFile("data/gate.json").then((b) => JSON.parse(td.decode(b)));
  getFile("data/countries.enc").catch(() => {});
  getFile("data/catalog.enc").catch(() => {});

  async function decryptBuffer(buf) {
    const u8 = new Uint8Array(buf);
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: u8.subarray(0, 12) }, aesKey, u8.subarray(12));
  }

  async function checkKey(rawKey, gate) {
    try {
      const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
      const u8 = fromB64(gate.check);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: u8.subarray(0, 12) }, key, u8.subarray(12));
      return td.decode(pt) === "ok" ? { key, rawKey } : null;
    } catch {
      return null;
    }
  }

  // La contraseña se normaliza (sin espacios, minúsculas) para que el
  // autocapitalizado del móvil no estropee el intento.
  async function tryPassword(password, gate) {
    const pw = password.replace(/\s+/g, "").toLowerCase();
    if (!pw) return null;
    const base = await crypto.subtle.importKey("raw", te.encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: fromB64(gate.salt), iterations: gate.iter, hash: "SHA-256" },
      base,
      256
    );
    return checkKey(new Uint8Array(bits), gate);
  }

  // ---------- Pantalla de contraseña ----------
  function askPassword(errorMsg) {
    return new Promise((resolve) => {
      let el = document.getElementById("vault-gate");
      if (!el) {
        el = document.createElement("div");
        el.id = "vault-gate";
        el.className = "vault-gate";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        el.setAttribute("aria-label", "Álbum privado");
        el.innerHTML = `
          <form class="vault-card" autocomplete="on">
            <span class="wordmark">Ahaztezina</span>
            <h1 class="vault-title">UDA 2026</h1>
            <p class="vault-text">Este álbum es privado.<br>Introduce la contraseña del grupo.</p>
            <input class="vault-input" type="password" name="password" autocomplete="current-password"
                   autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go"
                   placeholder="contraseña" aria-label="Contraseña" required />
            <p class="vault-error" role="alert" hidden></p>
            <button class="stamp-btn vault-btn" type="submit">Entrar</button>
          </form>`;
        document.body.appendChild(el);
        document.body.style.overflow = "hidden";
      }
      const form = el.querySelector("form");
      const input = el.querySelector("input");
      const err = el.querySelector(".vault-error");
      const btn = el.querySelector("button");
      btn.disabled = false;
      btn.textContent = "Entrar";
      err.hidden = !errorMsg;
      err.textContent = errorMsg || "";
      input.focus();
      form.onsubmit = (e) => {
        e.preventDefault();
        btn.disabled = true;
        btn.textContent = "Abriendo…";
        resolve(input.value);
      };
    });
  }

  function closeGate() {
    const el = document.getElementById("vault-gate");
    if (!el) return;
    document.body.style.overflow = "";
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 350);
  }

  async function unlock() {
    const gate = await gatePromise;
    let found = null;

    // 1. Enlace mágico  #p=contraseña  o  #k=clave (la que ya tiene Brochi)
    const hashParams = new URLSearchParams(location.hash.slice(1));
    const fromLink = hashParams.get("p");
    const keyLink = hashParams.get("k");
    if (fromLink || keyLink) history.replaceState(null, "", location.pathname + location.search);
    if (keyLink) {
      try {
        found = await checkKey(fromB64(keyLink), gate);
      } catch {
        /* clave mal formada: se pedirá la contraseña */
      }
    }
    if (!found && fromLink) found = await tryPassword(fromLink, gate);

    // 2. Clave recordada en este dispositivo
    if (!found) {
      try {
        const saved = localStorage.getItem(LS_KEY);
        if (saved) {
          found = await checkKey(fromB64(saved), gate);
          if (!found) localStorage.removeItem(LS_KEY); // contraseña cambiada
        }
      } catch {
        /* localStorage no disponible */
      }
    }

    // 3. Preguntar
    let error = "";
    while (!found) {
      const pw = await askPassword(error);
      found = await tryPassword(pw, gate);
      if (!found) error = "Esa contraseña no es correcta.";
    }

    aesKey = found.key;
    try {
      localStorage.setItem(LS_KEY, toB64(found.rawKey));
    } catch {
      /* modo privado: pedirá la contraseña la próxima vez */
    }

    // countries.js viaja cifrado: se descifra e inyecta como script normal
    // para que `COUNTRIES` exista como siempre.
    const code = td.decode(await decryptBuffer(await getFile("data/countries.enc")));
    const s = document.createElement("script");
    s.textContent = code;
    document.head.appendChild(s);

    closeGate();
    // Pide al navegador que no borre la clave guardada (evita reescribir la contraseña).
    try {
      navigator.storage?.persist?.();
    } catch {
      /* no soportado */
    }
  }

  const ready = unlock();
  ready.catch((err) => {
    console.error("No se pudo desbloquear:", err);
    const wrap = document.createElement("p");
    wrap.className = "gallery-error";
    wrap.textContent = "No he podido abrir el álbum. Comprueba la conexión y recarga.";
    document.body.appendChild(wrap);
  });

  // ---------- API para el resto de la web ----------
  async function fetchJSON(path) {
    await ready;
    return JSON.parse(td.decode(await decryptBuffer(await getFile(path))));
  }

  // Descifra un fichero y devuelve una URL blob utilizable en <img>/<video>.
  // Con tope de descargas simultáneas para no saturar la conexión móvil.
  const blobs = new Map();
  let active = 0;
  const waiting = [];
  const MAX_ACTIVE = 6;
  function slot(urgent) {
    if (active < MAX_ACTIVE) {
      active++;
      return Promise.resolve();
    }
    // El visor (foto que el usuario está mirando) pasa por delante del grid.
    return new Promise((res) => (urgent ? waiting.unshift(res) : waiting.push(res)));
  }
  function release() {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }

  function blobUrl(path, mime, urgent = false) {
    if (!blobs.has(path)) {
      const p = (async () => {
        await ready;
        await slot(urgent);
        try {
          const res = await fetch(path);
          if (!res.ok) throw new Error(`${path}: ${res.status}`);
          const plain = await decryptBuffer(await res.arrayBuffer());
          return URL.createObjectURL(new Blob([plain], { type: mime }));
        } finally {
          release();
        }
      })();
      p.catch(() => blobs.delete(path));
      blobs.set(path, p);
    }
    return blobs.get(path);
  }

  // <img data-enc="b/xxxx.bin"> -> se descifra al acercarse a la pantalla.
  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              if (!e.isIntersecting) continue;
              io.unobserve(e.target);
              loadImg(e.target);
            }
          },
          { rootMargin: "900px 0px" }
        )
      : null;

  function loadImg(img) {
    blobUrl(img.dataset.enc, "image/webp")
      .then((u) => (img.src = u))
      .catch(() => img.dispatchEvent(new Event("error")));
  }

  function hydrate(root = document) {
    root.querySelectorAll("img[data-enc]").forEach((img) => (io ? io.observe(img) : loadImg(img)));
    root.querySelectorAll("video[data-poster-enc]").forEach((v) => {
      blobUrl(v.dataset.posterEnc, "image/webp").then((u) => (v.poster = u)).catch(() => {});
    });
  }

  function run(fn) {
    return ready.then(fn);
  }

  return { run, ready, fetchJSON, blobUrl, hydrate };
})();
