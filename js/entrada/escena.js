// El paseo: se llega por mar al puerto, se entra en la cocina y las portadas de los
// álbumes se van pegando en la nevera. Lo abre js/entrada.js, ya con la contraseña puesta.
// three.module.min.js va guardado aquí (y no en un CDN) porque esta página maneja la clave de las fotos.
import * as THREE from './three.module.min.js';
import { mix, montar, ramp } from './motor.js';

const C = {
  sky:'#cfe6e3', sea:'#5b9d94', seaL:'#8cc4ba', seaD:'#3e6e64', paper:'#fbf8f2', dim:'#f1ecdf', brick:'#c1442d', brickD:'#9c341f', gold:'#d9a441', goldL:'#f0cd83', teal:'#3e6e64', tealL:'#5b8f84',
  ink:'#2b2e3a', soft:'#55596b', cork:'#b8895b', corkD:'#7f5934', stone:'#cbbfa9', stoneD:'#ab9e87', hill:'#86a878', hillD:'#739768', leaf:'#5c8a5a', glass:'#4a6770',
};
const STAMP = '"Special Elite", monospace', HAND = '"Caveat", cursive', DISP = '"Fraunces", serif';
const SEA = -1.3, FZ = -5.2; // nivel del agua y puerta de la nevera

/** fotos: una promesa por imán → { img, nombre } o null (entonces queda un dibujo) */
const escena = fotos => ({
  bg: C.sky, fog: [60, 210],
  fonts: ['600 80px Fraunces', '700 80px Caveat', '80px "Special Elite"'],
  ms: 16000,
  keys: wide => [[0, 0, 1.5, 42, 9], [.08, 0, 1.5, 38.5, 9], [.3, 0, 1.7, 14, 7], [.4, 0, 1.66, 6.4, 5], [.49, 0, 1.62, 1.3, 0], [.56, 0, 1.6, -.9, -2], [.68, 0, 1.45, -2.3, -3], [.78, 0, 1.3, -3, -2],
    ...(wide ? [[1, 0, 1.24, -3.3, -2]] : [[1, 0, 1.24, -3.22, -2]])],
  caps: [[.08, .2, 'Todo un verano cabe en este puerto.'], [.27, .39, 'Hay fiesta en el muelle.'], [.5, .61, 'Pasa, que está abierto.'], [.67, .79, 'Cada imán guarda un día.']],
  stops: [['Mar', 0], ['Muelle', .34], ['Cocina', .62], ['Nevera', 1]],
  live: p => p < .5,
  build(M) {
    const { THREE, Batch, V, card, tiled, glow, tex, fill, text, pen, S, rect, round, extrude, group, rnd } = M;
    const out = group(), home = group();
    const boats = [], flags = [];

    /* ───────────── 1 · El mar y el puerto ───────────── */
    {
      const b = new Batch();
      b.quad(V(-160, SEA, 90), V(160, SEA, 90), V(160, SEA, 9), V(-160, SEA, 9), C.sea, 1);
      // Montes, sol y nubes
      const hill = (x, y, z, a, c, d, col) => b.add(new THREE.SphereGeometry(1, 40, 20).scale(a, c, d), col, x, y, z);
      hill(-52, -4, -78, 62, 38, 26, '#a9c7ae'); hill(58, -4, -84, 66, 46, 26, '#b4cfb8'); hill(-20, -6, -46, 44, 33, 26, C.hillD); hill(26, -6, -42, 42, 27, 26, C.hill);
      card(out, 17, 17, -21, 74, -118, (g, W) => pen(g).dot('#f8dc93', W / 2, W / 2, W * .48), { alpha: true, fog: false, px: 16 });
      [[24, 66, 1], [-40, 60, .8], [2, 88, .7]].forEach(([x, y, k]) => [[0, 0, 5], [5, -.6, 3.8], [-5, -.8, 3.6], [1.8, 2.2, 3.6]].forEach(([a, c, r]) => b.disc(r * k, '#f4faf7', x + a * k, y + c * k, -112 + a * .02)));
      // Muelle
      b.box(160, 2.6, 9.6, C.stone, 0, -1.3, 4.2).box(160, .16, .5, C.dim, 0, .02, 9);
      for (let x = -40; x <= 40; x += 1.9) b.box(.05, 2, .04, C.stoneD, x + .9, -1.1, 9.03).box(1.9, .05, .04, C.stoneD, x, -.55 - .5 * (Math.round(x / 1.9) & 1), 9.03);
      [-6.5, -2.4, 2.4, 6.5, 11, -11].forEach(x => b.cyl(.13, .17, .42, C.ink, x, .3, 8.75).cyl(.2, .2, .08, C.ink, x, .5, 8.75));
      for (let i = 0; i < 5; i++) b.box(1.6, .2, .36, C.stoneD, 0, -.25 - i * .28, 9.2 + i * .34); // escalerilla
      // Casas: una fila pegada al muelle y otras subiendo por el monte
      const casa = (x0, w, h, z, col, wood, o = {}) => {
        const mid = x0 + w / 2; b.box(w, h, 5, col, mid, h / 2 + (o.y || 0), z - 2.5);
        const Y = o.y || 0, R = w * .24; b.add(extrude(S([[-w / 2, 0], [w / 2, 0], [0, R]]), .3), col, mid, Y + h, z - .3);
        [-1, 1].forEach(s => b.quad(V(mid + s * (w / 2 + .4), Y + h - .2, z + .6), V(mid, Y + h + R + .14, z + .6), V(mid, Y + h + R + .14, z - 5), V(mid + s * (w / 2 + .4), Y + h - .2, z - 5), C.brick, .96).quad(V(mid + s * (w / 2 + .4), Y + h - .2, z + .61), V(mid, Y + h + R + .14, z + .61), V(mid, Y + h + R - .1, z + .61), V(mid + s * (w / 2 + .4), Y + h - .44, z + .61), C.brickD, 1));
        const cols = o.cols || 2, fl = o.floors || Math.round(h / 2.9), fh = h / fl;
        for (let f = o.from || 0; f < fl; f++) {
          const y = Y + f * fh + fh * .56;
          for (let c = 0; c < cols; c++) { const x = x0 + (c + .5) * w / cols; b.box(1.02, 1.5, .06, C.paper, x, y, z + .01).box(.82, 1.3, .06, C.glass, x, y, z + .03, { shade: 1 }).box(.05, 1.3, .06, C.paper, x, y, z + .05).box(.82, .05, .06, C.paper, x, y + .2, z + .05); [-1, 1].forEach(s => b.box(.4, 1.5, .06, wood, x + s * .74, y, z + .05)); }
          if (f && (f + (o.alt || 0)) % 2) { b.box(w - .7, .1, .75, wood, mid, y - .86, z + .36).box(w - .7, .06, .06, wood, mid, y - .1, z + .7); for (let x = x0 + .4; x < x0 + w - .3; x += .2) b.box(.045, .72, .045, wood, x, y - .46, z + .7); if (f % 2) for (let x = x0 + .6; x < x0 + w - .5; x += .5) b.add(new THREE.IcosahedronGeometry(.16, 1), rnd() > .4 ? C.brick : C.leaf, x, y - .02, z + .74); }
        }
      };
      casa(-7.9, 4.9, 11.4, 0, '#f3d9a6', C.teal, { floors: 4 }); casa(3, 4.6, 12.4, 0, '#e3a38c', C.paper, { floors: 4, alt: 1 }); casa(7.6, 5, 10.2, 0, '#a9cbc3', C.brickD, { floors: 3 }); casa(-12.9, 5, 9.6, 0, C.dim, C.brickD, { floors: 3, alt: 1 }); casa(12.6, 5, 12, 0, C.paper, C.teal, { floors: 4 }); casa(-18.4, 5.5, 11.6, 0, '#e3a38c', C.teal, { floors: 4 }); casa(17.6, 6, 9.8, 0, '#f3d9a6', C.brickD, { floors: 3 }); casa(-24.6, 6.2, 10, 0, '#a9cbc3', C.paper, { floors: 3 });
      [[-15, 12, -17, '#f3d9a6'], [-8.6, 13.5, -19, C.paper], [4.2, 13.2, -18, '#a9cbc3'], [10.6, 12, -16, C.paper], [17, 10, -17, '#e3a38c'], [-22, 9.5, -15, C.paper], [-13, 19, -27, '#e3a38c'], [-5.4, 20.5, -30, '#f3d9a6'], [14.6, 17, -26, '#f3d9a6'], [-20, 17, -28, C.paper]].forEach(([x, y, z, col], i) => casa(x, 5, 6.4, z, col, [C.teal, C.brickD][i % 2], { y, floors: 2 }));
      // Iglesia
      b.box(4.4, 15, 4.4, '#dccfb6', 5.6, 24, -31).box(5, .5, 5, C.stoneD, 5.6, 31.6, -31).add(new THREE.ConeGeometry(3.4, 5, 4), C.brickD, 5.6, 34.3, -31, { ry: Math.PI / 4 }).box(1.1, 2, .1, C.ink, 5.6, 28.8, -28.7, { shade: 1 }).disc(.8, C.paper, 5.6, 25.8, -28.7).box(9, 8, 7, '#dccfb6', 12, 20.4, -33);
      for (let i = 0; i < 26; i++) { const x = -34 + i * 2.8, z = -23 - rnd() * 14, k = 1.4 + rnd() * 1.4; if (Math.abs(x - 2) > 5) b.add(new THREE.IcosahedronGeometry(k, 1), i % 2 ? C.leaf : '#6b9966', x, 12 + rnd() * 9, z); }

      // La casa de casa: blanca con entramado rojo
      const f = S([[-3, 0], [-.72, 0], [-.72, 2.4], [.72, 2.4], [.72, 0], [3, 0], [3, 9.4], [0, 11.6], [-3, 9.4]]); b.add(extrude(f, .3), C.paper, 0, 0, -.3);
      [-1, 1].forEach(s => b.quad(V(s * 3.6, 9.05, .8), V(0, 11.95, .8), V(0, 11.95, -5), V(s * 3.6, 9.05, -5), C.brick, .96).quad(V(s * 3.6, 9.05, .81), V(0, 11.95, .81), V(0, 11.6, .81), V(s * 3.6, 8.7, .81), C.brickD, 1));
      [2.95, 6, 9.1].forEach(y => b.box(6, .2, .1, C.brick, 0, y, .03)); [-2.9, 2.9].forEach(x => b.box(.2, 6.3, .1, C.brick, x, 6, .03)); [-1.05, 1.05].forEach(x => b.box(.14, 3, .08, C.brick, x, 7.55, .03));
      [-1, 1].forEach(s => { b.box(.13, 2, .08, C.brick, s * 2.45, 7.2, .02, { rz: s * .32 }); b.box(.14, 2.1, .08, C.brick, s * .9, 10.1, .02, { rz: s * .7 }); });
      const win = (x, y, w, h) => { b.box(w + .22, h + .22, .08, C.brickD, x, y, .03).box(w, h, .08, C.glass, x, y, .05, { shade: 1 }).box(.06, h, .08, C.paper, x, y, .07).box(w, .06, .08, C.paper, x, y + h * .15, .07); };
      [-1.95, 0, 1.95].forEach(x => win(x, 7.4, .95, 1.5)); [-1.7, 1.7].forEach(x => { win(x, 4.55, .95, 1.9); win(x * 1.09, 1.55, 1, 1.15); b.box(1.2, .24, .3, C.corkD, x * 1.09, .85, .16); for (let k = 0; k < 5; k++) b.add(new THREE.IcosahedronGeometry(.15, 1), k % 2 ? C.leaf : C.brick, x * 1.09 - .44 + k * .22, 1.02, .2); }); win(0, 4.55, 1, 2.1);
      b.box(5.5, .14, .95, C.brickD, 0, 3.2, .46).box(5.5, .09, .09, C.brickD, 0, 4.2, .9); for (let x = -2.7; x <= 2.71; x += .216) b.box(.06, .95, .06, C.brick, x, 3.74, .9);
      b.box(1.72, .16, .4, C.brickD, 0, 2.5, .1); [-.8, .8].forEach(x => b.box(.16, 2.42, .3, C.brickD, x, 1.2, .06)); b.box(1.7, .12, .8, C.stoneD, 0, .02, .4);
      // Fiesta: mesa, sombrilla, tabla de surf, cajas
      b.cyl(.03, .03, 2.5, C.dim, -3.5, 1.25, 4.4).add(new THREE.ConeGeometry(1.5, .6, 10), C.gold, -3.5, 2.6, 4.4); b.cyl(.55, .55, .05, C.paper, -3.5, .82, 4.4).cyl(.05, .05, .8, C.ink, -3.5, .4, 4.4); [[-3.7, 4.5, C.brick], [-3.35, 4.6, C.gold], [-3.45, 4.25, C.teal]].forEach(([x, z, c]) => b.cyl(.05, .04, .16, c, x, .92, z)); [-4.4, -2.65].forEach(x => b.box(.42, .06, .42, C.teal, x, .46, 4.5).box(.05, .5, .42, C.teal, x + Math.sign(x + 3.5) * .2, .72, 4.5).box(.36, .44, .36, C.tealL, x, .22, 4.5));
      b.add(extrude(round(-.27, 0, .54, 2.2, .26), .06), C.tealL, 2.42, .02, .32, { rx: -.1, rz: -.06 }).box(.06, 2, .02, C.paper, 2.47, 1.1, .3, { rx: -.1, rz: -.06 });
      [[3.7, .25, 5], [4.25, .25, 5.1], [3.95, .74, 5.05]].forEach(([x, y, z], i) => { b.box(.5, .44, .44, C.cork, x, y, z).box(.52, .06, .46, C.corkD, x, y + .1, z); for (let k = 0; k < 5; k++) b.add(new THREE.SphereGeometry(.09, 8, 6), i % 2 ? C.gold : C.brick, x - .18 + (k % 3) * .17, y + .25, z - .08 + (k > 2 ? .16 : 0)); });
      // Mástiles y banderines
      const COL = [C.brick, C.paper, C.gold, C.teal, '#e3a38c'];
      [7.6, 4.6, 2].forEach((z, r) => {
        const X = 5.2, h = 4.9 + r * .15, y = x => h - .85 * (1 - (x / X) ** 2); [-X, X].forEach(x => b.cyl(.06, .08, h + .2, C.paper, x, h / 2, z).add(new THREE.SphereGeometry(.12, 10, 8), C.gold, x, h + .2, z));
        const n = 26; for (let i = 0; i < n; i++) { const x1 = -X + i * 2 * X / n, x2 = x1 + 2 * X / n, m = (x1 + x2) / 2; b.quad(V(x1, y(x1), z), V(x2, y(x2), z), V(x2, y(x2) - .025, z), V(x1, y(x1) - .025, z), C.ink, 1).tri(V(x1 + .03, y(x1) - .02, z), V(x2 - .03, y(x2) - .02, z), V(m, y(m) - .46, z + .05), COL[(i + r * 2) % 5], 1); }
      });
      b.to(out);
      card(out, 3.7, .82, 0, 3.72, .97, (g, W, H) => { fill(g, C.paper, 0, 0, W, H); g.strokeStyle = C.brick; g.lineWidth = H * .05; g.strokeRect(H * .07, H * .07, W - H * .14, H * .86); text(g, 'UDA 2026', W / 2, H * .77, `600 ${H * .76}px ${DISP}`, C.brick, { max: W * .86 }); }, { px: 320 });
      // Gaviotas
      [[-4, 15, 10, 1], [5, 18, 4, .8], [1.5, 13.4, 14, .7]].forEach(([x, y, z, k], i) => { const m = card(out, 2 * k, .8 * k, x, y, z, (g, W, H) => { const { line } = pen(g); line([[W * .05, H * .35], [W * .28, H * .2], [W * .5, H * .62], [W * .72, H * .2], [W * .95, H * .35]], H * .13, '#fff'); }, { alpha: true }); flags.push([m, x, y, i]); });

      // Barcas: casco afilado por los dos lados, que se mecen
      const boat = (x, z, ry, L, col, o = {}) => {
        const g = group(x, SEA, z, out), q = new Batch(), n = 14, at = t => { const u = 2 * t - 1, w = L * .19 * (1 - u * u) ** .62; return { z: u * L / 2, w, y: .55 + .4 * u ** 4 }; };
        for (let i = 0; i < n; i++) { const a = at(i / n), c = at((i + 1) / n); [-1, 1].forEach(s => { q.quad(V(s * a.w * .62, -.2, a.z), V(s * c.w * .62, -.2, c.z), V(s * c.w, c.y, c.z), V(s * a.w, a.y, a.z), col).quad(V(s * a.w * 1.03, a.y - .16, a.z), V(s * c.w * 1.03, c.y - .16, c.z), V(s * c.w * 1.05, c.y + .02, c.z), V(s * a.w * 1.05, a.y + .02, a.z), C.paper, 1); }); q.quad(V(-a.w * .9, .26, a.z), V(-c.w * .9, .26, c.z), V(c.w * .9, .26, c.z), V(a.w * .9, .26, a.z), C.cork, .94); }
        [-.2, .16].forEach(t => q.box(L * .36, .07, .3, C.corkD, 0, .5, t * L));
        if (o.cabin) { q.box(L * .26, 1.3, L * .24, C.paper, 0, 1.1, L * .05).box(L * .3, .12, L * .28, col, 0, 1.8, L * .05).box(L * .2, .4, .04, C.glass, 0, 1.3, L * .172, { shade: 1 }).cyl(.05, .06, 3.2, C.ink, 0, 3, -L * .12).quad(V(0, 4.5, -L * .12), V(1.1, 4.3, -L * .12), V(1.1, 3.7, -L * .12), V(0, 3.9, -L * .12), C.gold, 1); }
        q.to(g); g.rotation.order = 'YXZ'; g.rotation.y = ry; boats.push([g, boats.length * 1.7]);
      };
      boat(-3.5, 28, .5, 4.4, C.brick); boat(3.4, 24.5, -.4, 4, C.teal); boat(-4.4, 18.6, 1.2, 4, C.gold); boat(5.4, 16, -.9, 5.6, '#3f6f9a', { cabin: 1 }); boat(-7.6, 12.6, 1.5, 4.4, C.teal); boat(3, 12.4, 1.45, 3.4, C.brick); boat(-12, 24, .3, 6, C.brick, { cabin: 1 }); boat(12.5, 26, -.6, 4.6, C.gold); boat(12, 12.8, 1.4, 5, C.brick); boat(-15, 13, 1.7, 4.6, '#3f6f9a');
    }
    // Brillos del agua
    const N = 110, glint = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .07).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.seaL }), N), gs = Array.from({ length: N }, () => [rnd() * 56 - 28, 9.8 + rnd() * 36, .5 + rnd() * 1.9, rnd() * 7]);
    glint.frustumCulled = false; out.add(glint); const m = new THREE.Matrix4();
    // Puerta
    const door = group(-.7, 0, -.14, out), db = new Batch();
    db.box(1.4, 2.38, .08, C.teal, .7, 1.19, 0).box(1.14, .85, .04, C.tealL, .7, .62, .04).box(1.14, .95, .04, C.paper, .7, 1.72, .04).box(1, .82, .04, C.glass, .7, 1.72, .06, { shade: 1 }).box(.05, .82, .04, C.paper, .7, 1.72, .08).add(new THREE.SphereGeometry(.055, 12, 8), C.gold, 1.26, 1.1, .1); db.to(door);

    /* ───────────── 2 · La cocina ───────────── */
    const X = 2.2, HH = 2.95, L = 5.95;
    {
      const b = new Batch(), mid = -L / 2;
      const floor = tex(256, 256, g => { fill(g, C.dim, 0, 0, 256, 256); fill(g, '#b7cfc8', 0, 0, 128, 128); fill(g, '#b7cfc8', 128, 128, 128, 128); }, true);
      const tile = tex(256, 256, g => { fill(g, C.paper, 0, 0, 256, 256); g.strokeStyle = '#d9d2c1'; g.lineWidth = 4; g.strokeRect(0, 0, 256, 256); }, true);
      tiled(home, X * 2, L, 0, .085, mid, floor, { rx: -Math.PI / 2, k: .8 });
      [-1, 1].forEach(s => { b.box(.1, HH, L - .32, C.goldL, s * (X + .05), HH / 2, mid - .16, { shade: .97 }); tiled(home, L, 1.35, s * (X - .005), .76, mid, tile, { ry: -s * Math.PI / 2, k: .2, tint: '#eef1ea' }); b.box(.04, .1, L, C.teal, s * (X - .01), 1.46, mid, { shade: .97 }); });
      b.box(X * 2, HH, .1, C.goldL, 0, HH / 2, -L - .05, { shade: 1 }).box(X * 2, .1, .04, C.teal, 0, 1.46, -L + .02, { shade: 1 }).box(X * 2, .1, L - .32, C.paper, 0, HH + .05, mid - .16, { shade: .97 }); tiled(home, X * 2, 1.35, 0, .76, -L + .005, tile, { k: .2 });
      for (let z = -.8; z > -L; z -= 1.05) b.box(X * 2, .15, .14, C.cork, 0, HH - .07, z);
      // Encimera, fogón y paella a la izquierda
      b.box(.62, .86, 4.4, C.teal, -X + .31, .5, -3.65).box(.68, .06, 4.5, C.cork, -X + .34, .96, -3.65); for (let i = 0; i < 5; i++) b.box(.03, .64, .74, C.tealL, -X + .625, .52, -1.95 - i * .86).box(.04, .04, .22, C.gold, -X + .65, .76, -1.95 - i * .86);
      b.box(.5, .02, .7, C.ink, -X + .33, 1, -3).cyl(.31, .27, .06, C.ink, -X + .36, 1.05, -3, { seg: 28 }).disc(.29, C.gold, -X + .36, 1.083, -3, { rx: -Math.PI / 2 }).cyl(.03, .03, .1, C.ink, -X + .36, 1.07, -2.66).cyl(.03, .03, .1, C.ink, -X + .36, 1.07, -3.34);
      for (let k = 0; k < 12; k++) { const a = k * 2.4, r = .06 + .19 * (k / 12); b.add(new THREE.SphereGeometry(.032, 8, 6), [C.brick, C.leaf, C.paper, '#e3a38c'][k % 4], -X + .36 + Math.cos(a) * r, 1.095, -3 + Math.sin(a) * r); }
      [[-4.1, .26, C.brick], [-4.38, .2, C.paper], [-4.62, .3, C.tealL]].forEach(([z, h, c]) => b.cyl(.09, .09, h, c, -X + .22, .99 + h / 2, z).cyl(.095, .095, .04, C.corkD, -X + .22, 1.01 + h, z));
      b.lathe([[.05, 0], [.055, .22], [.018, .3], [.018, .38]], C.leaf, -X + .24, .99, -2.2).lathe([[.05, 0], [.055, .2], [.018, .28], [.018, .36]], C.brickD, -X + .3, .99, -2.02);
      // Mesa a la derecha
      b.cyl(.56, .56, .05, C.cork, 1.5, .8, -2.7, { seg: 32 }).cyl(.05, .07, .72, C.corkD, 1.5, .42, -2.7).cyl(.3, .32, .04, C.corkD, 1.5, .1, -2.7); b.lathe([[.02, 0], [.12, .02], [.13, .12], [.04, .24], [.035, .34]], '#d7e6d8', 1.42, .83, -2.86).lathe([[0, .02], [.115, .03], [.12, .11]], '#8e2f3d', 1.42, .83, -2.86, { shade: 1 }); [[1.25, -2.5], [1.62, -2.42], [1.8, -2.8]].forEach(([x, z]) => b.cyl(.045, .035, .13, C.goldL, x, .89, z));
      [[1.3, -1.8, 0], [1.6, -3.65, 1]].forEach(([x, z, k]) => { b.box(.42, .05, .42, C.brick, x, .52, z).box(.42, .5, .05, C.brick, x, .84, z + (k ? -.2 : .2)); [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]].forEach(([a, c]) => b.box(.04, .44, .04, C.corkD, x + a, .3, z + c)); });
      // Balda con platos, sombrero, y lo que hay junto a la nevera
      b.box(1.1, .05, .24, C.cork, -1.42, 2.02, -L + .14).box(1.1, .05, .24, C.cork, 1.42, 2.02, -L + .14); [-1.78, -1.42, -1.06].forEach((x, i) => b.disc(.15, [C.paper, C.tealL, C.paper][i], x, 2.2, -L + .1).disc(.09, [C.brick, C.paper, C.gold][i], x, 2.2, -L + .11)); [1.05, 1.3, 1.55, 1.8].forEach((x, i) => b.cyl(.075, .06, .15, [C.brick, C.gold, C.tealL, C.paper][i], x, 2.12, -L + .16));
      b.box(1.15, .86, .56, C.teal, -1.62, .5, -L + .28).box(1.2, .06, .6, C.cork, -1.62, .96, -L + .3).cyl(.19, .15, .34, C.brick, 1.3, .26, -L + .45); for (let k = 0; k < 9; k++) b.add(new THREE.SphereGeometry(1, 8, 6).scale(.07, .34, .03), k % 2 ? C.leaf : '#6b9966', 1.3 + Math.sin(k * 1.4) * .16, .72 + (k % 3) * .16, -L + .45 + Math.cos(k * 1.4) * .1, { rz: -Math.sin(k * 1.4) * .5 });
      // Lámpara
      b.cyl(.008, .008, .5, C.ink, 0, HH - .25, -2.6).add(new THREE.ConeGeometry(.24, .2, 20, 1, true), C.brick, 0, HH - .55, -2.6).add(new THREE.SphereGeometry(.07, 12, 8), '#fff3cf', 0, HH - .64, -2.6, { shade: 1 });
      b.to(home); glow(home, 1.8, 1.8, 0, HH - .64, -2.58, '#ffd98a', .3);
      // Ventanas con el mar y la isla
      const view = (g, W, H) => { fill(g, C.paper, 0, 0, W, H); const e = W * .05; g.save(); g.beginPath(); g.rect(e, e, W - e * 2, H - e * 2); g.clip(); fill(g, C.sky, 0, 0, W, H); const { dot } = pen(g); dot('#fbe6b0', W * .72, H * .24, H * .1); fill(g, C.sea, 0, H * .56, W, H); dot(C.hillD, W * .36, H * .57, W * .17, H * .13); fill(g, C.sea, 0, H * .58, W, H * .4); g.fillStyle = C.seaL; for (let i = 0; i < 12; i++) g.fillRect((i * 97) % W, H * (.64 + (i % 5) * .06), W * .13, H * .012); g.restore(); fill(g, C.paper, W * .48, 0, W * .04, H); fill(g, C.paper, 0, H * .36, W, H * .035); };
      card(home, 1.5, 1.05, -X + .01, 2.05, -3, view, { ry: Math.PI / 2 }); card(home, 1.3, 1.05, X - .01, 2.05, -2.6, view, { ry: -Math.PI / 2 });
      card(home, .5, .62, X - .02, 1.98, -4.6, (g, W, H) => { fill(g, C.paper, 0, 0, W, H); fill(g, C.brick, 0, 0, W, H * .26); text(g, 'UDA', W / 2, H * .2, `${H * .17}px ${STAMP}`, C.paper); for (let i = 0; i < 28; i++) { fill(g, i % 3 ? C.dim : C.goldL, W * (.08 + (i % 7) * .124), H * (.33 + Math.floor(i / 7) * .155), W * .1, H * .12); if (i % 3 === 0) { g.strokeStyle = C.brick; g.lineWidth = 3; g.beginPath(); g.arc(W * (.13 + (i % 7) * .124), H * (.39 + Math.floor(i / 7) * .155), W * .05, 0, 7); g.stroke(); } } }, { ry: -Math.PI / 2, px: 400 });
    }

    /* ───────────── 3 · La nevera ───────────── */
    const FW = 1.2, FH = 2.02;
    {
      const b = new Batch(), z = FZ - .62;
      b.add(new THREE.ExtrudeGeometry(round(-FW / 2 + .03, .17, FW - .06, FH - .06, .13), { depth: .56, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 4, curveSegments: 14 }), C.brick, 0, 0, z);
      b.box(FW - .02, .018, .02, C.brickD, 0, 1.74, FZ - .025, { shade: 1 }); [-.42, .42].forEach(x => b.cyl(.04, .03, .12, C.ink, x, .12, FZ - .2));
      [[1.42, .4], [1.86, .16]].forEach(([y, h]) => b.box(.035, h, .035, '#e9ecec', -FW / 2 + .075, y, FZ + .045, { shade: 1 }).box(.03, .03, .06, '#c4caca', -FW / 2 + .075, y + h / 2 - .03, FZ + .01).box(.03, .03, .06, '#c4caca', -FW / 2 + .075, y - h / 2 + .03, FZ + .01));
      b.to(home);
      card(home, 1.36, .84, 0, .089, FZ - .26, (g, W, H) => { g.fillStyle = 'rgba(43,46,58,.12)'; g.beginPath(); g.ellipse(W / 2, H / 2, W * .5, H * .5, 0, 0, 7); g.fill(); }, { alpha: true, rx: -Math.PI / 2 });
    }
    // Letras de imán
    [...'AHAZTEZINA'].forEach((s, i) => card(home, .1, .13, -.4 + i * .093, 1.875 + (i % 3 - 1) * .012, FZ + .012, (g, W, H) => { g.lineJoin = 'round'; g.font = `600 ${H * .92}px ${DISP}`; g.textAlign = 'center'; g.strokeStyle = 'rgba(80,20,10,.35)'; g.lineWidth = H * .05; g.strokeText(s, W / 2 + H * .02, H * .86); text(g, s, W / 2, H * .84, `600 ${H * .92}px ${DISP}`, [C.goldL, C.paper, '#a9d5ca', '#f3b8a0'][i % 4], { max: W * .96 }); }, { alpha: true, rz: ((i * 37) % 7 - 3) * .035, px: 1400, fog: false }));

    /* Dibujos de reserva, por si una portada no se puede abrir */
    const sea = (g, W, H, sky = C.sky, hor = .55) => { fill(g, sky, 0, 0, W, H); fill(g, C.sea, 0, H * hor, W, H); g.fillStyle = C.seaL; for (let i = 0; i < 7; i++) g.fillRect((i * 61) % W, H * (hor + .07 + (i % 4) * .09), W * .16, H * .014); };
    const PICS = [
      (g, W, H) => { sea(g, W, H); const { poly, line, dot } = pen(g); dot('#fbe6b0', W * .76, H * .2, W * .1); poly(C.brick, [[W * .2, H * .62], [W * .8, H * .62], [W * .68, H * .76], [W * .3, H * .76]]); line([[W * .5, H * .62], [W * .5, H * .16]], W * .02, C.ink); poly(C.paper, [[W * .53, H * .2], [W * .76, H * .57], [W * .53, H * .57]]); poly(C.goldL, [[W * .47, H * .28], [W * .28, H * .57], [W * .47, H * .57]]); },
      (g, W, H) => { fill(g, C.tealL, 0, 0, W, H); const { dot } = pen(g), x = W / 2, y = H / 2; dot(C.ink, x, y, W * .4); dot(C.gold, x, y, W * .35); for (let k = 0; k < 16; k++) { const a = k * 2.4, r = W * .3 * Math.sqrt(k / 16); dot([C.brick, C.leaf, C.paper, '#e98a6d'][k % 4], x + Math.cos(a) * r, y + Math.sin(a) * r, W * .042); } dot(C.ink, W * .06, y, W * .05); dot(C.ink, W * .94, y, W * .05); },
      (g, W, H) => { fill(g, '#2c3358', 0, 0, W, H); const { line } = pen(g); [[.34, .32, .2, C.goldL], [.7, .24, .15, '#f08a72'], [.62, .56, .17, '#8fd0c3']].forEach(([x, y, r, c]) => { for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line([[W * (x + Math.cos(a) * r * .35), H * y + W * Math.sin(a) * r * .35], [W * (x + Math.cos(a) * r), H * y + W * Math.sin(a) * r]], W * .017, c); } }); fill(g, '#171b33', 0, H * .84, W, H); for (let i = 0; i < 8; i++) fill(g, '#171b33', i * W / 8, H * (.76 + (i % 3) * .03), W / 9, H * .2); },
      (g, W, H) => { fill(g, C.goldL, 0, 0, W, H); const { poly, dot, line } = pen(g); dot(C.brick, W * .5, H * .4, W * .2); fill(g, C.teal, 0, H * .62, W, H); [.24, .42, .6, .78].forEach((x, i) => { const y = H * (.6 - (i % 2) * .04); dot(C.ink, W * x, y, W * .062); line([[W * x, y + W * .1], [W * x, H * .82]], W * .1, C.ink); line([[W * x, y + W * .13], [W * (x + (i % 2 ? .1 : -.1)), y - W * .08]], W * .03, C.ink); }); },
      (g, W, H) => { sea(g, W, H, '#f3b8a0', .5); const { poly, dot } = pen(g); dot(C.paper, W * .3, H * .3, W * .1); poly(C.hillD, [[W * .4, H * .56], [W * .7, H * .26], [W, H * .2], [W, H * .56]]); poly(C.goldL, [[0, H], [0, H * .78], [W, H * .68], [W, H]]); },
      (g, W, H) => { fill(g, C.dim, 0, 0, W, H); fill(g, C.stone, 0, H * .8, W, H); fill(g, C.brickD, W * .27, H * .16, W * .46, H * .68); fill(g, C.brick, W * .31, H * .2, W * .38, H * .64); fill(g, C.brickD, W * .35, H * .26, W * .3, H * .2); fill(g, C.brickD, W * .35, H * .52, W * .3, H * .26); pen(g).dot(C.gold, W * .63, H * .54, W * .025); },
      (g, W, H) => { fill(g, C.sky, 0, 0, W, H); const { dot, line } = pen(g); dot(C.hill, W * .4, H * 1.02, W * .8, H * .42); [[.42, .62], [.52, .6]].forEach(([x, y]) => dot(C.paper, W * x, H * y, W * .15, W * .1)); dot(C.ink, W * .44, H * .59, W * .06, W * .045); dot(C.paper, W * .71, H * .53, W * .075, W * .06); dot('#e3a38c', W * .765, H * .55, W * .035); dot(C.ink, W * .7, H * .515, W * .011); line([[W * .67, H * .48], [W * .63, H * .45]], W * .025, C.ink); [.34, .42, .55, .61].forEach(x => line([[W * x, H * .67], [W * x, H * .79]], W * .03, C.paper)); },
      (g, W, H) => { fill(g, C.teal, 0, 0, W, H); const { poly, dot, line } = pen(g); [[.32, .5, C.goldL], [.66, .5, '#f08a72']].forEach(([x, y, c], i) => { poly('rgba(255,255,255,.35)', [[W * (x - .13), H * .3], [W * (x + .13), H * .3], [W * (x + .09), H * .76], [W * (x - .09), H * .76]]); poly(c, [[W * (x - .115), H * .42], [W * (x + .115), H * .42], [W * (x + .09), H * .76], [W * (x - .09), H * .76]]); line([[W * (x + .02), H * .5], [W * (x + .1), H * .16]], W * .025, C.paper); dot(C.leaf, W * (x - .1), H * .3, W * .055); }); },
      (g, W, H) => { fill(g, '#f3d9a6', 0, 0, W, H); fill(g, C.stone, 0, H * .82, W, H); [[.06, .36, .5, C.paper, C.brick], [.36, .24, .6, '#e3a38c', C.teal], [.68, .4, .44, '#a9cbc3', C.brickD]].forEach(([x, y, h, c, w]) => { fill(g, c, W * x, H * y, W * .28, H * h); pen(g).poly(C.brickD, [[W * (x - .02), H * y], [W * (x + .14), H * (y - .1)], [W * (x + .3), H * y]]); [0, 1].forEach(i => [0, 1].forEach(k => fill(g, w, W * (x + .05 + i * .12), H * (y + .08 + k * .17), W * .07, H * .09))); }); },
      (g, W, H) => { fill(g, C.brick, 0, 0, W, H); const { line, dot } = pen(g); for (let k = 0; k < 14; k++) line([[W * .5, H * .5], [W * .5 + Math.cos(k * Math.PI / 7) * W, H * .5 + Math.sin(k * Math.PI / 7) * W]], W * .06, C.brickD); dot(C.paper, W * .5, H * .5, W * .27); text(g, 'GORA!', W * .5, H * .535, `600 ${W * .15}px ${DISP}`, C.brick); },
      (g, W, H) => { sea(g, W, H, C.sky, .36); const { dot, poly } = pen(g); [[.5, .62, 1], [.24, .8, .5], [.76, .84, .5]].forEach(([x, y, k]) => { dot(k === 1 ? C.paper : C.goldL, W * x, H * y, W * .22 * k, W * .12 * k); dot(k === 1 ? C.leaf : C.goldL, W * (x + .19 * k), H * y - W * .17 * k, W * .095 * k); poly(C.gold, [[W * (x + .27 * k), H * y - W * .2 * k], [W * (x + .4 * k), H * y - W * .15 * k], [W * (x + .27 * k), H * y - W * .12 * k]]); dot(C.ink, W * (x + .21 * k), H * y - W * .19 * k, W * .015); }); },
    ];
    const total = Math.min(12, fotos.length), shots = [];
    for (let i = 0; i < total; i++) {
      const r = Math.floor(i / 4), k = i % 4, n = Math.min(4, total - r * 4), y = 1.55 - r * .37;
      const w = .245, h = .315, x = (k - (n - 1) / 2) * .262 + .035, draw = PICS[i % PICS.length], g = group(x, y - .02 + ((i * 5) % 3 - 1) * .012, FZ, home);
      card(g, w + .02, h + .02, .006, -.01, .004, (c, W, H) => { c.fillStyle = 'rgba(70,15,8,.32)'; c.fillRect(W * .04, H * .04, W * .92, H * .92); }, { alpha: true, px: 100, fog: false });
      const polaroid = (c, W, H, pic, nombre) => {
        fill(c, C.paper, 0, 0, W, H); const e = W * .07, pw = W - e * 2, ph = H * .74;
        c.save(); c.beginPath(); c.rect(e, e, pw, ph); c.clip(); c.translate(e, e); pic(c, pw, ph); c.restore();
        if (nombre) text(c, nombre, W / 2, H * .935, `700 ${H * .125}px ${HAND}`, C.ink, { max: W * .86 });
      };
      const foto = card(g, w, h, 0, 0, .01, (c, W, H) => polaroid(c, W, H, (a, b, d) => fill(a, C.dim, 0, 0, b, d)), { px: 1300, fog: false });
      fotos[i].then(f => {
        const t = foto.material.map, cv = t.image;
        polaroid(cv.getContext('2d'), cv.width, cv.height, f?.img ? (a, b, d) => { const im = f.img, s = Math.max(b / im.naturalWidth, d / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s; a.drawImage(im, (b - iw) / 2, (d - ih) / 2, iw, ih); } : draw, f?.nombre);
        t.needsUpdate = true; M.repaint();
      });
      new Batch().cyl(.021, .023, .018, [C.gold, C.teal, C.ink, C.paper][i % 4], 0, h / 2 - .008, .022, { rx: Math.PI / 2, shade: 1 }).disc(.014, ['#f0cd83', '#6fa598', '#565a6c', '#fff'][i % 4], 0, h / 2 - .008, .0315).to(g);
      shots.push([g, g.position.clone(), ((i * 37) % 9 - 4) * .022, i]);
    }

    const q = new THREE.Quaternion(), sc = V(1, 1, 1), pos = V(0, 0, 0);
    return (p, t) => {
      out.visible = p < .55; home.visible = p > .3;
      if (p < .5) {
        boats.forEach(([g, k]) => { g.position.y = SEA + Math.sin(t * 1.1 + k) * .06; g.rotation.z = Math.sin(t * .9 + k) * .035; g.rotation.x = Math.sin(t * .7 + k * 2) * .02; });
        flags.forEach(([g, x, y, k]) => { g.position.x = x + Math.sin(t * .25 + k * 2) * 2.4; g.position.y = y + Math.sin(t * .8 + k) * .35; });
        gs.forEach(([x, z, w, k], j) => { const s = .5 + .5 * Math.sin(t * .8 + k); sc.set(w * (.3 + s), 1, 1); glint.setMatrixAt(j, m.compose(pos.set(x + Math.sin(t * .2 + k) * .6, SEA + .012, z), q, sc)); }); glint.instanceMatrix.needsUpdate = true;
      }
      door.rotation.y = ramp(p, .41, .475) * 1.75;
      shots.forEach(([g, o, r, k]) => { const a = .765 + k * .148 / shots.length, u = ramp(p, a, a + .05); g.visible = p > a; g.position.set(o.x * mix(1.5, 1, u), o.y + (1 - u) * .35, FZ + (1 - u) * 1.3); g.rotation.z = r + (1 - u) * (k % 2 ? .9 : -.9); });
    };
  },
});

export const mountEntrada = (host, { fotos, ...opts }) => montar(THREE, host, escena(fotos), opts);
