/* Poker Polacco — interfaccia. Il motore (probabilità, avversari) è in motore.js. */
(function () {
  "use strict";
  const M = window.Motore;
  const $ = id => document.getElementById(id);
  const NOMI_BOT = ["Pascal", "Fermat", "Bernoulli", "Laplace", "Gauss", "Bayes", "Poisson",
                    "Markov", "Kolmogorov"];
  const ETICHETTE_SCALA = ["carta alta", "coppia", "scala", "doppia c.", "tris", "full",
                           "poker", "sc. colore"];
  const ETICHETTE_BREVI = ["c. alta", "coppia", "scala", "doppia", "tris", "full", "poker", "s. col."];
  const rnd = M.generatore((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);

  let impost = { n: 4, livello: "campione", velocita: 800, calcolatore: true };
  let S = null;           // stato della partita
  let sel = null;         // chiamata che sto preparando: {cat, p}
  let timer = null, gettone = 0;
  let calc = { chiave: null, esatte: null, ascolto: null };

  // ---------------------------------------------------------------- utilità
  const pct = p => {
    if (p >= 0.9995) return "100%";
    if (p > 0 && p < 0.001) return "<0,1%";
    const v = p * 100;
    return (v < 10 ? v.toFixed(1) : v.toFixed(0)).replace(".", ",") + "%";
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function leggiStat() {
    try { return JSON.parse(localStorage.getItem("pokerPolacco.stat")) || { giocate: 0, vinte: 0 }; }
    catch (e) { return { giocate: 0, vinte: 0 }; }
  }
  function scriviStat(s) { try { localStorage.setItem("pokerPolacco.stat", JSON.stringify(s)); } catch (e) { /* niente */ } }

  function htmlCarta(c, classi) {
    const v = M.VALORI[c >> 2], s = M.SEMI[c & 3];
    const rossa = (c & 3) === 1 || (c & 3) === 2;
    return `<div class="carta ${rossa ? "rossa" : ""} ${classi || ""}" role="img" aria-label="${M.NOMI_VALORI[c >> 2]} di ${["picche", "cuori", "quadri", "fiori"][c & 3]}">` +
      `<span class="v">${v}</span><span class="s">${s}</span><span class="g">${s}</span></div>`;
  }

  // ---------------------------------------------------------------- partita
  const vivi = () => S.giocatori.filter(g => g.vivo);
  function prossimoVivo(id) {
    const n = S.giocatori.length;
    for (let k = 1; k <= n; k++) { const g = S.giocatori[(id + k) % n]; if (g.vivo) return g.id; }
    return id;
  }
  function ordineDa(id) {
    const out = [], n = S.giocatori.length;
    for (let k = 0; k < n; k++) { const g = S.giocatori[(id + k) % n]; if (g.vivo) out.push(g); }
    return out;
  }

  function nuovaPartita() {
    gettone++; clearTimeout(timer);
    const n = impost.n;
    const nomi = M.mescola(NOMI_BOT.slice(), rnd).slice(0, n - 1);
    S = {
      giocatori: [{ id: 0, nome: "Tu", umano: true }].concat(nomi.map((nm, i) => ({ id: i + 1, nome: nm, umano: false })))
        .map(g => Object.assign(g, { carte: 1, mano: [], vivo: true, fumetto: null })),
      livello: impost.livello,
      apre: Math.floor(rnd() * n),
      fase: "turno", giro: 0, auto: false, contata: false, umanoFuori: false,
    };
    $("preparazione").hidden = true;
    $("partita").hidden = false;
    nuovoGiro();
  }

  function nuovoGiro() {
    clearTimeout(timer);
    S.giro++;
    const mazzo = M.mescola(Array.from({ length: 52 }, (_, i) => i), rnd);
    let p = 0;
    for (const g of S.giocatori) {
      g.mano = g.vivo ? mazzo.slice(p, p + g.carte).sort((a, b) => a - b) : [];
      if (g.vivo) p += g.carte;
      g.fumetto = null;
    }
    S.chiamata = -1; S.chiChiama = null; S.storia = []; S.esito = null; S.fase = "turno";
    S.turno = S.apre;
    sel = null; calc.chiave = null;
    avanza();
  }

  function avanza() {
    if (S.fase !== "turno") { render(); return; }
    const g = S.giocatori[S.turno];
    if (g.umano) { preparaSelezione(); render(); return; }
    g.fumetto = { tipo: "pensa" };
    render();
    const mio = gettone;
    const attesa = S.umanoFuori ? Math.min(impost.velocita, 250) : impost.velocita;
    timer = setTimeout(() => {
      if (mio !== gettone) return;
      const d = M.decidi(S.livello, statoPer(g), rnd);
      esegui(g, d.mossa);
    }, attesa);
  }

  function statoPer(g) {
    return {
      io: g.id, mie: g.mano, chiamata: S.chiamata,
      storia: S.storia.map(h => ({ id: h.id, chiamata: h.chiamata })),
      ordine: ordineDa(g.id).map(x => ({ id: x.id, carte: x.carte })),
    };
  }

  function esegui(g, mossa) {
    if (mossa === M.DUBITO) { g.fumetto = { tipo: "dubita" }; risolvi(g); return; }
    S.chiamata = mossa; S.chiChiama = g.id;
    S.storia.push({ id: g.id, chiamata: mossa });
    g.fumetto = { tipo: "chiama", chiamata: mossa };
    S.turno = prossimoVivo(g.id);
    calc.chiave = null;
    avanza();
  }

  function risolvi(dubitatore) {
    const tavolo = [];
    for (const g of vivi()) tavolo.push(...g.mano);
    const vera = M.vera(S.chiamata, tavolo);
    const perdente = vera ? dubitatore : S.giocatori[S.chiChiama];
    perdente.carte++;
    const fuori = perdente.carte >= 5;
    if (fuori) perdente.vivo = false;
    S.esito = { dubitatore: dubitatore.id, chiamante: S.chiChiama, chiamata: S.chiamata, vera, perdente: perdente.id, fuori };
    S.apre = fuori ? prossimoVivo(perdente.id) : perdente.id;
    S.fase = "svelato";
    if (perdente.umano && fuori) S.umanoFuori = true;
    if (vivi().length === 1) {
      S.fase = "fine";
      S.vincitore = vivi()[0].id;
      if (!S.contata) {
        const st = leggiStat();
        st.giocate++; if (S.vincitore === 0) st.vinte++;
        scriviStat(st); S.contata = true;
      }
    }
    render();
    if (S.fase === "svelato" && S.auto) {
      const mio = gettone;
      timer = setTimeout(() => { if (mio === gettone) nuovoGiro(); }, 1400);
    }
  }

  // ---------------------------------------------------------------- la mia chiamata
  function selDa(i) { const c = M.CHIAMATE[i]; return { cat: c.cat, p: c.p.slice() }; }
  function selIndice() { return sel ? M.indice(sel.cat, sel.p) : -1; }
  function preparaSelezione() {
    const i = selIndice();
    if (i <= S.chiamata) sel = S.chiamata < M.NC - 1 ? selDa(S.chiamata + 1) : null;
  }
  function mioTurno() { return S && S.fase === "turno" && S.giocatori[S.turno].umano; }
  const legale = i => i > S.chiamata;
  function scegliIndice(i) { if (mioTurno() && legale(i)) { sel = selDa(i); render(); } }

  function primaLegaleInCategoria(k) {
    for (let i = M.INIZIO_CAT[k]; i < M.INIZIO_CAT[k + 1]; i++) if (legale(i)) return i;
    return -1;
  }

  function renderMossa() {
    const attiva = mioTurno();
    $("mossa").classList.toggle("inattiva", !attiva);
    const cur = S.chiamata;
    // categorie
    let h = "";
    M.CATEGORIE.forEach((nome, k) => {
      const ok = attiva && primaLegaleInCategoria(k) >= 0;
      const prem = attiva && sel && sel.cat === k;
      h += `<button type="button" data-cat="${k}" aria-pressed="${prem}" ${ok ? "" : "disabled"}>${nome}</button>`;
    });
    $("categorie").innerHTML = h;
    // valori
    let v = "";
    if (attiva && sel) {
      const fila = (etich, voci) => `<div class="fila"><span>${etich}</span>${voci}</div>`;
      const chip = (txt, attr, ok, prem) =>
        `<button type="button" ${attr} aria-pressed="${prem}" ${ok ? "" : "disabled"}>${txt}</button>`;
      const k = sel.cat;
      if (k === 0 || k === 1 || k === 4 || k === 6) {
        let voci = "";
        for (let r = 0; r < 13; r++) voci += chip(M.VALORI[r], `data-a="${r}"`, legale(M.indice(k, [r])), sel.p[0] === r);
        v = fila("Valore", voci);
      } else if (k === 2 || k === 7) {
        let voci = "";
        for (let w = 0; w < 10; w++) voci += chip(M.VALORI[M.FINESTRE[w][4]], `data-a="${w}"`, legale(M.indice(k, [w])), sel.p[0] === w);
        v = fila("Fino al", voci);
      } else if (k === 3) {
        let v1 = "", v2 = "";
        for (let hh = 1; hh < 13; hh++) v1 += chip(M.VALORI[hh], `data-a="${hh}"`, legale(M.indice(3, [hh, hh - 1])), sel.p[0] === hh);
        for (let l = 0; l < 12; l++) v2 += chip(M.VALORI[l], `data-b="${l}"`, l < sel.p[0] && legale(M.indice(3, [sel.p[0], l])), sel.p[1] === l);
        v = fila("Coppia più alta", v1) + fila("Coppia più bassa", v2);
      } else {
        let v1 = "", v2 = "";
        for (let x = 0; x < 13; x++) v1 += chip(M.VALORI[x], `data-a="${x}"`, legale(M.indice(5, [x, x === 12 ? 11 : 12])), sel.p[0] === x);
        for (let y = 0; y < 13; y++) v2 += chip(M.VALORI[y], `data-b="${y}"`, y !== sel.p[0] && legale(M.indice(5, [sel.p[0], y])), sel.p[1] === y);
        v = fila("Tris di", v1) + fila("Coppia di", v2);
      }
    }
    $("valori").innerHTML = v;
    const i = selIndice();
    if (!S || S.fase !== "turno") $("anteprima").innerHTML = "";
    else if (!attiva) $("anteprima").innerHTML = `<span class="tenue">Tocca a ${esc(S.giocatori[S.turno].nome)}.</span>`;
    else if (i >= 0 && legale(i)) $("anteprima").innerHTML = `Chiamerai <b>${M.nome(i)}</b>`;
    else if (cur === M.NC - 1) $("anteprima").innerHTML = `Sopra la scala reale non si può andare: resta solo il dubbio.`;
    else $("anteprima").innerHTML = `<span class="tenue">Scegli una chiamata più alta di ${M.nome(cur)}.</span>`;
    $("chiama").disabled = !(attiva && i >= 0 && legale(i));
    $("dubito").disabled = !(attiva && cur >= 0);
  }

  $("categorie").addEventListener("click", e => {
    const b = e.target.closest("button[data-cat]");
    if (!b || !mioTurno()) return;
    const k = +b.dataset.cat;
    const i = primaLegaleInCategoria(k);
    if (i >= 0) { sel = selDa(i); render(); }
  });
  $("valori").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || !mioTurno() || !sel) return;
    const k = sel.cat;
    if (b.dataset.a !== undefined) {
      const a = +b.dataset.a;
      if (k === 3) {
        let l = sel.p[1] < a && legale(M.indice(3, [a, sel.p[1]])) ? sel.p[1] : -1;
        if (l < 0) for (let x = 0; x < a; x++) if (legale(M.indice(3, [a, x]))) { l = x; break; }
        sel = { cat: 3, p: [a, l] };
      } else if (k === 5) {
        let y = sel.p[1] !== a && legale(M.indice(5, [a, sel.p[1]])) ? sel.p[1] : -1;
        if (y < 0) for (let x = 0; x < 13; x++) if (x !== a && legale(M.indice(5, [a, x]))) { y = x; break; }
        sel = { cat: 5, p: [a, y] };
      } else sel = { cat: k, p: [a] };
    } else if (b.dataset.b !== undefined) {
      sel = { cat: k, p: [sel.p[0], +b.dataset.b] };
    }
    render();
  });
  $("chiama").addEventListener("click", () => {
    const i = selIndice();
    if (mioTurno() && legale(i)) esegui(S.giocatori[0], i);
  });
  $("dubito").addEventListener("click", () => {
    if (mioTurno() && S.chiamata >= 0) esegui(S.giocatori[0], M.DUBITO);
  });

  // ---------------------------------------------------------------- calcolatore
  function aggiornaCalcolo() {
    const io = S.giocatori[0];
    if (!io.vivo || S.fase !== "turno") return false;
    const chiave = S.giro + "|" + S.storia.length;
    if (calc.chiave === chiave) return true;
    const altri = ordineDa(0).filter(g => g.id !== 0).map(g => ({ id: g.id, carte: g.carte }));
    let K = 0;
    for (const g of altri) K += g.carte;
    calc.esatte = M.probabilitaEsatte(io.mano, K);
    calc.ascolto = M.probabilitaAscolto(io.mano, 0, altri,
      S.storia.map(h => ({ id: h.id, chiamata: h.chiamata })), { S: 3000, rnd });
    calc.chiave = chiave;
    return true;
  }

  function barre(i) {
    return `<div class="barra"><span>solo le tue carte</span><span class="traccia"><span class="riemp" style="width:${(calc.esatte[i] * 100).toFixed(1)}%"></span></span><span class="num">${pct(calc.esatte[i])}</span></div>` +
      `<div class="barra"><span>con le chiamate</span><span class="traccia"><span class="riemp ascolto" style="width:${(calc.ascolto[i] * 100).toFixed(1)}%"></span></span><span class="num">${pct(calc.ascolto[i])}</span></div>`;
  }

  function renderCalcolatore() {
    const corpo = $("calc-corpo");
    $("calc-on").checked = impost.calcolatore;
    if (!impost.calcolatore) { corpo.innerHTML = `<p class="calc-spento">Il calcolatore è spento: si gioca a occhio.</p>`; return; }
    if (!S) { corpo.innerHTML = `<p class="calc-spento">Inizia una partita: qui vedrai la probabilità che ogni chiamata sia vera.</p>`; return; }
    if (!S.giocatori[0].vivo) { corpo.innerHTML = `<p class="calc-spento">Sei fuori: il calcolatore torna alla prossima partita.</p>`; return; }
    if (!aggiornaCalcolo()) { corpo.innerHTML = `<p class="calc-spento">Giro finito. Le probabilità tornano con le nuove carte.</p>`; return; }
    const cur = S.chiamata;
    let h = "";
    if (cur >= 0) h += `<div class="misura"><div class="etich">Sul tavolo: <b>${M.nome(cur)}</b></div>${barre(cur)}</div>`;
    else h += `<div class="misura"><div class="etich">Nessuna chiamata sul tavolo.</div></div>`;
    const i = selIndice();
    if (mioTurno() && i >= 0 && i > cur) h += `<div class="misura"><div class="etich">La tua scelta: <b>${M.nome(i)}</b></div>${barre(i)}</div>`;
    if (mioTurno()) {
      const soglia = M.LIVELLI.campione.soglia(vivi().length);
      const p = calc.ascolto;
      let txt;
      if (cur >= 0 && (cur === M.NC - 1 || p[cur] < soglia)) txt = `dubiterebbe: la chiamata sul tavolo è sotto il ${Math.round(soglia * 100)}%.`;
      else {
        let best = -1, scelta = -1;
        for (let k = cur + 1; k < M.NC; k++) if (p[k] > best) best = p[k];
        for (let k = M.NC - 1; k > cur; k--) if (p[k] >= best - 1e-12) { scelta = k; break; }
        txt = `chiamerebbe <b>${M.nome(scelta)}</b>.`;
      }
      h += `<p class="consiglio">Un campione al tuo posto ${txt}</p>`;
    }
    // rilanci più probabili
    const cand = [];
    for (let k = cur + 1; k < M.NC; k++) cand.push(k);
    cand.sort((a, b) => calc.ascolto[b] - calc.ascolto[a] || b - a);
    h += `<div class="etich tenue">Rilanci più probabili</div><ul class="rilanci"><li class="intest"><span></span><span>carte</span><span>chiamate</span></li>`;
    for (const k of cand.slice(0, 6)) {
      h += `<li><button type="button" data-i="${k}" ${mioTurno() ? "" : "disabled"}><span>${M.nome(k)}</span><span class="num">${pct(calc.esatte[k])}</span><span class="num">${pct(calc.ascolto[k])}</span></button></li>`;
    }
    h += `</ul><p class="nota">«Solo le tue carte» è esatta. «Con le chiamate» è una stima su 3000 mani simulate, come fanno esperti e campioni: chi chiama una carta di solito ce l'ha.</p>`;
    corpo.innerHTML = h;
  }
  $("calc-corpo").addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (b) scegliIndice(+b.dataset.i);
  });
  $("calc-on").addEventListener("change", e => { impost.calcolatore = e.target.checked; render(); });

  // ---------------------------------------------------------------- tavolo
  function renderTavolo() {
    const svela = S.fase !== "turno";
    const ev = S.esito ? M.CHIAMATE[S.esito.chiamata].valori : [];
    const classeCarta = c => svela && ev.indexOf(c >> 2) >= 0 ? (S.esito.vera ? "vera-ok" : "evidenzia") : "";
    // avversari, nell'ordine di gioco dopo di te
    let h = "";
    for (let k = 1; k < S.giocatori.length; k++) {
      const g = S.giocatori[k];
      const turno = S.fase === "turno" && S.turno === g.id;
      let carte = "";
      if (svela && g.mano.length) carte = g.mano.map(c => htmlCarta(c, "piccola " + classeCarta(c))).join("");
      else if (g.vivo) carte = Array.from({ length: g.carte }, () => `<div class="carta piccola dorso" aria-hidden="true"></div>`).join("");
      let fum = "", cls = "";
      const f = g.fumetto;
      if (f && f.tipo === "pensa") { fum = "ci pensa"; cls = "pensa"; }
      else if (f && f.tipo === "dubita") { fum = "Dubito!"; cls = "dubita"; }
      else if (f && f.tipo === "chiama") { fum = M.nome(f.chiamata); cls = "chiama"; }
      else if (g.vivo && S.fase === "turno" && S.apre === g.id && S.chiamata < 0) fum = "apre il giro";
      const stato = g.vivo ? `${g.carte} ${g.carte === 1 ? "carta" : "carte"}` : "fuori";
      h += `<div class="seggio ${turno ? "di-turno" : ""} ${g.vivo || (svela && g.mano.length) ? "" : "fuori"}">` +
        `<div class="nome"><b>${esc(g.nome)}</b><span>${stato}</span></div>` +
        `<div class="carte">${carte}</div><div class="fumetto ${cls}">${esc(fum)}</div></div>`;
    }
    $("avversari").innerHTML = h;

    // la chiamata sul tavolo
    const chi = id => id === 0 ? "Tu" : S.giocatori[id].nome;
    if (S.chiamata < 0) {
      const ap = S.giocatori[S.apre];
      $("sul-tavolo").innerHTML = `<div class="chi">${ap.umano ? "Apri tu il giro." : esc(ap.nome) + " apre il giro."}</div><div class="cosa vuoto">nessuna chiamata</div>`;
    } else {
      $("sul-tavolo").innerHTML = `<div class="chi">${S.chiChiama === 0 ? "Hai chiamato" : esc(chi(S.chiChiama)) + " ha chiamato"}</div><div class="cosa">${M.nome(S.chiamata)}</div>`;
    }
    $("storia").innerHTML = S.storia.slice(0, -1).map(x => `<li><b>${esc(chi(x.id))}</b> ${M.nome(x.chiamata)}</li>`).join("");

    // esito del dubito
    const E = S.esito;
    if (E) {
      const d = S.giocatori[E.dubitatore], c = S.giocatori[E.chiamante], p = S.giocatori[E.perdente];
      const frase = (d.umano ? "Hai dubitato" : esc(d.nome) + " ha dubitato") + ` di «${M.nome(E.chiamata)}», chiamata ${c.umano ? "da te" : "da " + esc(c.nome)}.`;
      let perde;
      if (p.umano) perde = E.fuori ? "Perdi il giro e sei fuori." : `Perdi il giro: ora hai ${p.carte} carte.`;
      else perde = E.fuori ? `Perde ${esc(p.nome)}, che è fuori.` : `Perde ${esc(p.nome)}, che ora ha ${p.carte} carte.`;
      let bott = "";
      if (S.fase === "fine") {
        const v = S.giocatori[S.vincitore];
        perde += ` <b>${v.umano ? "Hai vinto la partita!" : esc(v.nome) + " vince la partita."}</b>`;
        bott = `<button type="button" class="primario" data-az="nuova">Nuova partita</button>`;
      } else if (S.umanoFuori && !S.auto) {
        bott = `<button type="button" class="primario" data-az="guarda">Guarda come finisce</button><button type="button" data-az="nuova">Nuova partita</button>`;
      } else if (!S.auto) {
        bott = `<button type="button" class="primario" data-az="giro">Prossimo giro</button>`;
      }
      $("esito").innerHTML = `<p class="verdetto ${E.vera ? "vera" : "falsa"}">La chiamata è ${E.vera ? "vera" : "falsa"}.</p><p>${frase} ${perde}</p><div class="bottoni">${bott}</div>`;
      $("esito").hidden = false;
    } else { $("esito").hidden = true; $("esito").innerHTML = ""; }

    // le mie carte
    const io = S.giocatori[0];
    $("mie-carte").innerHTML = io.mano.length ? io.mano.map(c => htmlCarta(c, classeCarta(c))).join("") : `<div class="carta vuota"></div>`;
    $("mie-info").textContent = io.vivo
      ? `Hai ${io.carte} ${io.carte === 1 ? "carta" : "carte"}: alla quinta sei fuori.`
      : "Sei fuori da questa partita.";
  }
  $("esito").addEventListener("click", e => {
    const b = e.target.closest("button[data-az]");
    if (!b) return;
    if (b.dataset.az === "giro") nuovoGiro();
    else if (b.dataset.az === "guarda") { S.auto = true; nuovoGiro(); }
    else if (b.dataset.az === "nuova") mostraPreparazione();
  });

  // ---------------------------------------------------------------- scala delle chiamate
  const tela = $("scala"), tip = $("scala-tip");
  let geo = null;
  function posizione(i) {                                 // 0..1 lungo la scala
    const c = M.CHIAMATE[i].cat;
    const n = M.INIZIO_CAT[c + 1] - M.INIZIO_CAT[c];
    return (c + (i - M.INIZIO_CAT[c] + 0.5) / n) / 8;
  }
  function daPosizione(t) {
    const c = Math.max(0, Math.min(7, Math.floor(t * 8)));
    const n = M.INIZIO_CAT[c + 1] - M.INIZIO_CAT[c];
    const j = Math.max(0, Math.min(n - 1, Math.floor((t * 8 - c) * n)));
    return M.INIZIO_CAT[c] + j;
  }
  function disegnaScala() {
    const dpr = window.devicePixelRatio || 1;
    const W = tela.clientWidth, H = tela.clientHeight;
    if (!W || !H) return;
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
    const g = tela.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const verticale = H > W;
    // la striscia dei gradini e lo spazio per le etichette
    geo = verticale
      ? { verticale, a0: H - 4, a1: 4, b0: W - 34, b1: W - 6 }      // asse: dal basso in alto
      : { verticale, a0: 4, a1: W - 4, b0: 30, b1: H - 10 };
    const lungo = t => geo.a0 + (geo.a1 - geo.a0) * t;
    const cur = S ? S.chiamata : -1;
    const p = (impost.calcolatore && S && S.fase === "turno" && S.giocatori[0].vivo && aggiornaCalcolo()) ? calc.ascolto : null;
    g.font = "12px 'Alegreya Sans', system-ui, sans-serif";
    g.textBaseline = "middle";
    for (let k = 0; k < 8; k++) {
      // etichetta e separatore della banda
      const m = lungo((k + 0.5) / 8);
      g.fillStyle = "#A9B9CB";
      if (verticale) { g.textAlign = "right"; g.fillText(ETICHETTE_SCALA[k], geo.b0 - 6, m); }
      else {
        g.textAlign = "center";
        g.font = "11px 'Alegreya Sans', system-ui, sans-serif";
        g.fillText((W < 620 ? ETICHETTE_BREVI : ETICHETTE_SCALA)[k], m, 12);
      }
      if (k > 0) {
        const s = lungo(k / 8);
        g.strokeStyle = "rgba(233,238,244,.35)"; g.lineWidth = 1;
        g.beginPath();
        if (verticale) { g.moveTo(geo.b0 - 4, s); g.lineTo(geo.b1, s); } else { g.moveTo(s, geo.b0 - 2); g.lineTo(s, geo.b1); }
        g.stroke();
      }
    }
    // i gradini
    for (let i = 0; i < M.NC; i++) {
      const c = M.CHIAMATE[i].cat;
      const n = M.INIZIO_CAT[c + 1] - M.INIZIO_CAT[c];
      const passo = Math.abs(geo.a1 - geo.a0) / 8 / n;
      const t = posizione(i);
      let alfa;
      if (i <= cur) alfa = 0.07;
      else if (p) alfa = 0.1 + 0.9 * p[i];
      else alfa = (i - M.INIZIO_CAT[c]) % 2 ? 0.28 : 0.4;
      g.fillStyle = `rgba(251,248,241,${alfa.toFixed(3)})`;
      const spessore = Math.max(1, passo - (passo > 3 ? 1 : 0));
      const centro = lungo(t);
      if (verticale) g.fillRect(geo.b0, centro - spessore / 2, geo.b1 - geo.b0, spessore);
      else g.fillRect(centro - spessore / 2, geo.b0, spessore, geo.b1 - geo.b0);
    }
    // segni: chiamata sul tavolo (arancio) e chiamata scelta (avorio)
    const segno = (i, colore, spesso) => {
      const m = lungo(posizione(i));
      g.strokeStyle = colore; g.lineWidth = spesso;
      g.beginPath();
      if (verticale) { g.moveTo(geo.b0 - 5, m); g.lineTo(geo.b1 + 3, m); } else { g.moveTo(m, geo.b0 - 4); g.lineTo(m, geo.b1 + 3); }
      g.stroke();
    };
    const i = S && mioTurno() ? selIndice() : -1;
    if (i > cur) segno(i, "#FBF8F1", 2);
    if (cur >= 0) segno(cur, "#EB6834", 3);
    tela.classList.toggle("cliccabile", !!(S && mioTurno()));
    tela.setAttribute("aria-label", cur >= 0 ? `Scala delle chiamate: sul tavolo ${M.nome(cur)}, gradino ${cur + 1} di 306` : "Scala delle chiamate: nessuna chiamata sul tavolo");
  }
  function indiceDaEvento(e) {
    if (!geo) return -1;
    const r = tela.getBoundingClientRect();
    const a = geo.verticale ? e.clientY - r.top : e.clientX - r.left;
    const t = (a - geo.a0) / (geo.a1 - geo.a0);
    if (t < 0 || t > 1) return -1;
    return daPosizione(t);
  }
  tela.addEventListener("mousemove", e => {
    const i = indiceDaEvento(e);
    if (i < 0) { tip.hidden = true; return; }
    let txt = M.nome(i);
    if (impost.calcolatore && S && S.fase === "turno" && S.giocatori[0].vivo && calc.ascolto) txt += ": " + pct(calc.ascolto[i]);
    tip.textContent = txt;
    tip.hidden = false;
    const larg = tip.offsetWidth;
    tip.style.left = Math.max(6, Math.min(window.innerWidth - larg - 6, e.clientX - larg - 14)) + "px";
    tip.style.top = (e.clientY - 14) + "px";
  });
  tela.addEventListener("mouseleave", () => { tip.hidden = true; });
  tela.addEventListener("click", e => { const i = indiceDaEvento(e); if (i >= 0) scegliIndice(i); });
  window.addEventListener("resize", () => disegnaScala());

  // ---------------------------------------------------------------- render
  function renderStat() {
    const st = leggiStat();
    $("statistiche").textContent = st.giocate ? `Partite vinte: ${st.vinte} su ${st.giocate}` : "";
  }
  function render() {
    renderStat();
    if (S) { renderTavolo(); renderMossa(); }
    renderCalcolatore();
    disegnaScala();
  }

  // ---------------------------------------------------------------- preparazione
  function mostraPreparazione() {
    gettone++; clearTimeout(timer);
    S = null; sel = null;
    $("partita").hidden = true;
    $("preparazione").hidden = false;
    const f = $("form-prep");
    f.num.value = impost.n; $("num-val").textContent = impost.n;
    f.calcolatore.checked = impost.calcolatore;
    for (const r of f.livello) r.checked = r.value === impost.livello;
    for (const r of f.velocita) r.checked = +r.value === impost.velocita;
    render();
  }
  $("form-prep").num.addEventListener("input", e => { $("num-val").textContent = e.target.value; });
  $("form-prep").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    impost = {
      n: +f.num.value,
      livello: f.livello.value,
      velocita: +f.velocita.value,
      calcolatore: f.calcolatore.checked,
    };
    nuovaPartita();
  });
  $("nuova").addEventListener("click", mostraPreparazione);

  mostraPreparazione();
})();
