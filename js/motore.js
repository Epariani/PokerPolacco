/* Poker Polacco — motore del gioco (stesso modello dell'articolo, casella 13).
 *
 * Carte 0..51: valore = c >> 2 (0 = 2, ..., 12 = asso), seme = c & 3.
 * Le 306 chiamate sono in ordine crescente: carta alta (13), coppia (13),
 * scala (10), doppia coppia (78), tris (13), full (156), poker (13), scala colore (10).
 * Una chiamata parla di TUTTE le carte sul tavolo.
 */
(function (radice) {
  "use strict";

  const VALORI = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const NOMI_VALORI = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "fante", "donna", "re", "asso"];
  const SEMI = ["♠", "♥", "♦", "♣"];
  const CATEGORIE = ["carta alta", "coppia", "scala", "doppia coppia", "tris", "full",
                     "poker", "scala colore"];
  const NR = 13;
  const FINESTRE = [[12, 0, 1, 2, 3]];
  for (let t = 4; t <= 12; t++) FINESTRE.push([t - 4, t - 3, t - 2, t - 1, t]);

  // ------------------------------------------------------------- chiamate
  const CHIAMATE = [];   // {cat, p: [..], valori: [ranghi coinvolti], req: [[r,q],...]}
  for (let r = 0; r < NR; r++) CHIAMATE.push({ cat: 0, p: [r] });
  for (let r = 0; r < NR; r++) CHIAMATE.push({ cat: 1, p: [r] });
  for (let w = 0; w < 10; w++) CHIAMATE.push({ cat: 2, p: [w] });
  for (let h = 0; h < NR; h++) for (let l = 0; l < h; l++) CHIAMATE.push({ cat: 3, p: [h, l] });
  for (let r = 0; r < NR; r++) CHIAMATE.push({ cat: 4, p: [r] });
  for (let x = 0; x < NR; x++) for (let y = 0; y < NR; y++) if (x !== y) CHIAMATE.push({ cat: 5, p: [x, y] });
  for (let r = 0; r < NR; r++) CHIAMATE.push({ cat: 6, p: [r] });
  for (let w = 0; w < 10; w++) CHIAMATE.push({ cat: 7, p: [w] });
  const NC = CHIAMATE.length; // 306
  const QUANTE = { 0: 1, 1: 2, 4: 3, 6: 4 };
  const INIZIO_CAT = [];
  CHIAMATE.forEach((c, i) => {
    if (INIZIO_CAT[c.cat] === undefined) INIZIO_CAT[c.cat] = i;
    if (c.cat in QUANTE) { c.req = [[c.p[0], QUANTE[c.cat]]]; c.valori = [c.p[0]]; }
    else if (c.cat === 2 || c.cat === 7) { c.valori = FINESTRE[c.p[0]].slice(); c.req = c.valori.map(r => [r, 1]); }
    else if (c.cat === 3) { c.req = [[c.p[0], 2], [c.p[1], 2]]; c.valori = c.p.slice(); }
    else { c.req = [[c.p[0], 3], [c.p[1], 2]]; c.valori = c.p.slice(); }
  });
  INIZIO_CAT.push(NC);

  function indice(cat, p) {
    for (let i = INIZIO_CAT[cat]; i < INIZIO_CAT[cat + 1]; i++) {
      const c = CHIAMATE[i];
      if (c.p.length === p.length && c.p.every((v, j) => v === p[j])) return i;
    }
    return -1;
  }

  function nome(i) {
    const c = CHIAMATE[i];
    const v = r => NOMI_VALORI[r];
    switch (c.cat) {
      case 0: return "carta alta " + v(c.p[0]);
      case 1: return "coppia di " + v(c.p[0]);
      case 2: return "scala al " + v(FINESTRE[c.p[0]][4]);
      case 3: return "doppia coppia " + v(c.p[0]) + " e " + v(c.p[1]);
      case 4: return "tris di " + v(c.p[0]);
      case 5: return "full di " + v(c.p[0]) + " e " + v(c.p[1]);
      case 6: return "poker di " + v(c.p[0]);
      default: return c.p[0] === 9 ? "scala reale" : "scala colore al " + v(FINESTRE[c.p[0]][4]);
    }
  }

  // ------------------------------------------------------------- verità
  function conteggi(carte) {
    const cnt = new Int8Array(NR);
    const pres = new Uint8Array(52);
    for (const c of carte) { cnt[c >> 2]++; pres[c] = 1; }
    return { cnt, pres };
  }

  function veraDa(i, cnt, pres) {
    const c = CHIAMATE[i];
    if (c.cat === 7) {
      const w = FINESTRE[c.p[0]];
      for (let s = 0; s < 4; s++) {
        let ok = true;
        for (const r of w) if (!pres[r * 4 + s]) { ok = false; break; }
        if (ok) return true;
      }
      return false;
    }
    for (const [r, q] of c.req) if (cnt[r] < q) return false;
    return true;
  }

  function vera(i, carte) {
    const { cnt, pres } = conteggi(carte);
    return veraDa(i, cnt, pres);
  }

  // tutte le 306 verità in un colpo solo (usata dal Monte Carlo)
  function tutteVere(cnt, pres, out) {
    let k = 0;
    for (let r = 0; r < NR; r++) out[k++] = cnt[r] >= 1 ? 1 : 0;
    for (let r = 0; r < NR; r++) out[k++] = cnt[r] >= 2 ? 1 : 0;
    for (let w = 0; w < 10; w++) {
      const f = FINESTRE[w];
      out[k++] = (cnt[f[0]] && cnt[f[1]] && cnt[f[2]] && cnt[f[3]] && cnt[f[4]]) ? 1 : 0;
    }
    for (let h = 0; h < NR; h++) for (let l = 0; l < h; l++) out[k++] = (cnt[h] >= 2 && cnt[l] >= 2) ? 1 : 0;
    for (let r = 0; r < NR; r++) out[k++] = cnt[r] >= 3 ? 1 : 0;
    for (let x = 0; x < NR; x++) for (let y = 0; y < NR; y++) if (x !== y) out[k++] = (cnt[x] >= 3 && cnt[y] >= 2) ? 1 : 0;
    for (let r = 0; r < NR; r++) out[k++] = cnt[r] >= 4 ? 1 : 0;
    for (let w = 0; w < 10; w++) {
      const f = FINESTRE[w];
      let v = 0;
      for (let s = 0; s < 4 && !v; s++) {
        if (pres[f[0] * 4 + s] && pres[f[1] * 4 + s] && pres[f[2] * 4 + s] &&
            pres[f[3] * 4 + s] && pres[f[4] * 4 + s]) v = 1;
      }
      out[k++] = v;
    }
    return out;
  }

  // ------------------------------------------------------------- probabilità esatte
  const C = [];
  for (let n = 0; n < 64; n++) {
    C.push(new Float64Array(64));
    C[n][0] = 1;
    for (let k = 1; k <= n; k++) C[n][k] = C[n - 1][k - 1] + (k <= n - 1 ? C[n - 1][k] : 0);
  }
  const comb = (n, k) => (k < 0 || n < 0 || k > n) ? 0 : C[n][k];

  /* P(chiamata vera) per tutte le chiamate, esatta: le K carte degli altri sono
   * un sottoinsieme a caso delle carte che non si vedono (ipergeometrica
   * multivariata; inclusione-esclusione sui semi per le scale colore). */
  function probabilitaEsatte(mie, K, scarti) {
    scarti = scarti || [];
    const nota = new Uint8Array(52);
    for (const c of mie) nota[c] = 1;
    for (const c of scarti) nota[c] = 1;
    let N = 0;
    for (let c = 0; c < 52; c++) if (!nota[c]) N++;
    const m = new Int8Array(NR), a = new Int8Array(NR);
    for (const c of mie) m[c >> 2]++;
    for (let r = 0; r < NR; r++) a[r] = 4 - m[r];
    for (const c of scarti) a[c >> 2]--;
    const den = comb(N, K);
    const P = new Float64Array(NC);
    // code ipergeometriche per un valore: coda[r][j] = P(gli altri hanno >= j carte di r)
    const coda = [];
    for (let r = 0; r < NR; r++) {
      const t = new Float64Array(6);
      for (let k = 4; k >= 0; k--) t[k] = t[k + 1] + comb(a[r], k) * comb(N - a[r], K - k) / den;
      coda.push(t);
    }
    const due = (r, m1, s, m2) => {                      // P(k_r >= m1, k_s >= m2)
      let tot = 0;
      for (let k1 = m1; k1 <= a[r]; k1++)
        for (let k2 = m2; k2 <= a[s]; k2++)
          tot += comb(a[r], k1) * comb(a[s], k2) * comb(N - a[r] - a[s], K - k1 - k2);
      return tot / den;
    };
    const serve = (r, q) => Math.max(0, q - m[r]);
    for (let i = 0; i < NC; i++) {
      const c = CHIAMATE[i];
      if (c.cat in QUANTE) {
        const j = serve(c.p[0], QUANTE[c.cat]);
        P[i] = j > 4 ? 0 : coda[c.p[0]][j];
      } else if (c.cat === 3 || c.cat === 5) {
        const [[r, q1], [s, q2]] = c.req;
        P[i] = due(r, serve(r, q1), s, serve(s, q2));
      } else if (c.cat === 2) {
        let poly = [1];
        let A = 0;
        for (const r of FINESTRE[c.p[0]]) {
          const f = [];
          for (let k = 0; k <= 4; k++) f.push(k < serve(r, 1) ? 0 : comb(a[r], k));
          const nuovo = new Array(poly.length + 4).fill(0);
          for (let x = 0; x < poly.length; x++) for (let y = 0; y < 5; y++) nuovo[x + y] += poly[x] * f[y];
          poly = nuovo;
          A += a[r];
        }
        let tot = 0;
        for (let j = 0; j < poly.length; j++) tot += poly[j] * comb(N - A, K - j);
        P[i] = tot / den;
      } else {                                            // scala colore
        const w = FINESTRE[c.p[0]];
        const manc = [], ok = [];
        for (let s = 0; s < 4; s++) {
          let mm = 0, possibile = true;
          for (const r of w) {
            const carta = r * 4 + s;
            if (mie.indexOf(carta) < 0) mm++;
            if (scarti.indexOf(carta) >= 0) possibile = false;
          }
          manc.push(mm); ok.push(possibile);
        }
        let tot = 0;
        for (let sub = 1; sub < 16; sub++) {
          let M = 0, possibile = true, bit = 0;
          for (let s = 0; s < 4; s++) if (sub >> s & 1) { M += manc[s]; bit++; if (!ok[s]) possibile = false; }
          if (!possibile) continue;
          tot += (bit % 2 ? 1 : -1) * comb(N - M, K - M) / den;
        }
        P[i] = tot;
      }
      P[i] = Math.min(1, Math.max(0, P[i]));
    }
    return P;
  }

  // ------------------------------------------------------------- caso
  function generatore(seme) {                            // mulberry32
    let t = (seme >>> 0) || 1;
    return function () {
      t += 0x6D2B79F5;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r ^= r + Math.imul(r ^ r >>> 7, 61 | r);
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }

  function mescola(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* Stima bayesiana dell'"ascoltatore": si campionano S possibili mani degli
   * altri giocatori e si pesa ciascuna con eps^b, dove b è il numero di
   * chiamate altrui che la mano di chi le ha fatte non sostiene (chi chiama
   * dovrebbe avere almeno una carta dei valori che nomina).
   *   altri:  [{id, carte}] nell'ordine del tavolo
   *   storia: [{id, chiamata}] chiamate del giro (anche le proprie: ignorate) */
  function probabilitaAscolto(mie, io, altri, storia, opz) {
    opz = opz || {};
    const S = opz.S || 1500, eps = opz.eps || 0.1, rnd = opz.rnd || Math.random;
    const prove = storia.filter(h => h.id !== io);
    let K = 0;
    for (const g of altri) K += g.carte;
    if (!prove.length) return probabilitaEsatte(mie, K);
    const nota = new Uint8Array(52);
    for (const c of mie) nota[c] = 1;
    const pool = [];
    for (let c = 0; c < 52; c++) if (!nota[c]) pool.push(c);
    const blocco = {};
    let pos = 0;
    for (const g of altri) { blocco[g.id] = [pos, pos + g.carte]; pos += g.carte; }
    const somma = new Float64Array(NC);
    const vere = new Uint8Array(NC);
    let wtot = 0;
    const cnt = new Int8Array(NR), pres = new Uint8Array(52);
    const lb = Math.log(eps);
    const pesi = new Float64Array(S);
    const campioni = [];
    let maxlog = -Infinity;
    for (let s = 0; s < S; s++) {
      // estrazione parziale di Fisher-Yates delle prime K carte
      for (let i = 0; i < K; i++) {
        const j = i + Math.floor(rnd() * (pool.length - i));
        const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      const mano = pool.slice(0, K);
      let lw = 0;
      for (const h of prove) {
        const [x, y] = blocco[h.id] || [0, 0];
        const vals = CHIAMATE[h.chiamata].valori;
        let sost = false;
        for (let i = x; i < y && !sost; i++) if (vals.indexOf(mano[i] >> 2) >= 0) sost = true;
        if (!sost) lw += lb;
      }
      pesi[s] = lw;
      if (lw > maxlog) maxlog = lw;
      campioni.push(mano);
    }
    for (let s = 0; s < S; s++) {
      const w = Math.exp(pesi[s] - maxlog);
      cnt.fill(0); pres.fill(0);
      for (const c of mie) { cnt[c >> 2]++; pres[c] = 1; }
      for (const c of campioni[s]) { cnt[c >> 2]++; pres[c] = 1; }
      tutteVere(cnt, pres, vere);
      for (let i = 0; i < NC; i++) if (vere[i]) somma[i] += w;
      wtot += w;
    }
    for (let i = 0; i < NC; i++) somma[i] /= wtot;
    return somma;
  }

  // ------------------------------------------------------------- giocatori artificiali
  /* livelli:
   *   principiante: "sordo", P(vera | sue carte), dubita sotto 1/2
   *   esperto:      "ascoltatore", tiene conto delle chiamate, dubita sotto 1/2
   *   campione:     ascoltatore con la soglia migliore trovata nell'articolo
   *                 (1/2 in due, 0,4 in tre, 0,3 in quattro, 0,2 da cinque in su) */
  const LIVELLI = {
    principiante: { nome: "Principianti", ascolta: false, soglia: () => 0.5 },
    esperto: { nome: "Esperti", ascolta: true, soglia: () => 0.5 },
    campione: { nome: "Campioni", ascolta: true, soglia: n => n <= 2 ? 0.5 : n === 3 ? 0.4 : n === 4 ? 0.3 : 0.2 },
  };
  const DUBITO = -1;

  function decidi(livello, stato, rnd) {
    const L = LIVELLI[livello];
    const altri = stato.ordine.filter(g => g.id !== stato.io).map(g => ({ id: g.id, carte: g.carte }));
    let K = 0;
    for (const g of altri) K += g.carte;
    const p = L.ascolta
      ? probabilitaAscolto(stato.mie, stato.io, altri, stato.storia, { rnd })
      : probabilitaEsatte(stato.mie, K);
    const cur = stato.chiamata;
    const soglia = L.soglia(stato.ordine.length);
    if (cur >= 0 && (cur === NC - 1 || p[cur] < soglia)) return { mossa: DUBITO, p };
    let best = -1;
    for (let i = cur + 1; i < NC; i++) if (p[i] > best) best = p[i];
    let scelta = cur + 1;
    for (let i = NC - 1; i > cur; i--) if (p[i] >= best - 1e-12) { scelta = i; break; }
    return { mossa: scelta, p };
  }

  const API = {
    VALORI, NOMI_VALORI, SEMI, CATEGORIE, FINESTRE, CHIAMATE, NC, INIZIO_CAT, LIVELLI, DUBITO,
    indice, nome, vera, conteggi, veraDa, probabilitaEsatte, probabilitaAscolto, decidi,
    generatore, mescola,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else radice.Motore = API;
})(typeof window !== "undefined" ? window : globalThis);
