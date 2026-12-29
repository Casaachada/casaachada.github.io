// Casa Achada: busca por número do vídeo ou nome, atalhos dos vídeos recentes, destaque, categorias e "me surpreenda".
// Tudo leva para o link de afiliado do produto.
(function () {
  const D = window.VITRINE || { config: {}, produtos: [] };
  const P = D.produtos;
  const $ = (id) => document.getElementById(id);
  const chamado = $("chamado"), destaque = $("destaque"), atalhos = $("atalhos");
  const grade = $("grade"), busca = $("busca"), chipsEl = $("chips"), vazio = $("vazio");
  const porCodigo = new Map(P.map((p) => [String(p.codigo), p]));

  if (D.config.nome) { $("marca").textContent = D.config.nome; document.title = D.config.nome; }
  if (D.config.subtitulo) $("sub").textContent = D.config.subtitulo;

  // ---------- formatação ----------
  const reais = (v) => {
    const [i, c] = v.toFixed(2).split(".");
    return `<small>R$</small>${i.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${c}`;
  };
  const dataCurta = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  };
  const milhar = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const hoje = new Date(D.atualizado || Date.now());
  const novo = (p) => p.ultimoVideo && (hoje - new Date(p.ultimoVideo + "T12:00:00-03:00")) / 864e5 < 2;
  const topVendas = P.filter((p) => p.vendidos).sort((a, b) => b.vendidos - a.vendidos).slice(0, 3).map((p) => p.codigo);

  function midia(p, extra) {
    if (!p.midia) return `<div class="midia">${extra || ""}</div>`;
    return `<div class="midia">${extra || ""}<img src="${p.midia.capa}" alt="" loading="lazy">` +
      `<video muted playsinline loop preload="none" poster="${p.midia.capa}" data-src="${p.midia.video}"></video></div>`;
  }
  function prova(p) {
    const itens = [];
    if (p.nota) itens.push(`<span><span class="estrela">★</span> ${p.nota.toFixed(1).replace(".", ",")}</span>`);
    if (p.vendidos) itens.push(`<span>${milhar(p.vendidos)} vendidos</span>`);
    return itens.length ? `<div class="prova">${itens.join("")}</div>` : "";
  }
  const selo = (p) => (novo(p) ? `<span class="selo">Novo</span>` : topVendas.includes(p.codigo) ? `<span class="selo">Mais vendido</span>` : "");
  const atributos = (p, origem) => `href="${esc(p.link)}" rel="sponsored nofollow noopener" data-codigo="${p.codigo}" data-origem="${origem}"`;

  function cartao(p) {
    return `<a class="cartao" ${atributos(p, "grade")}>
      ${midia(p, `<span class="num">${p.codigo}</span>${selo(p)}`)}
      <div class="cartao-info">
        <p class="cartao-nome">${esc(p.nome)}</p>
        ${p.preco ? `<span class="preco">${reais(p.preco)}</span><p class="preco-data">Preço de ${dataCurta(p.precoEm)}</p>` : ""}
        ${prova(p)}
        <span class="botao">Ver na Shopee</span>
      </div>
    </a>`;
  }

  // ---------- lista com busca e categorias ----------
  let categoriaAtual = "Tudo";
  const categorias = ["Tudo", ...new Set(P.map((p) => p.categoria).filter(Boolean))];
  chipsEl.innerHTML = categorias.map((c) => `<button type="button" class="chip" role="tab" aria-selected="${c === "Tudo"}">${esc(c)}</button>`).join("");
  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    categoriaAtual = b.textContent;
    chipsEl.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    toque(8);
    desenharGrade();
  });

  // destaque some quando a pessoa já achou pelo número ou está procurando por nome
  function mostrarDestaque() {
    destaque.hidden = !chamado.hidden || (busca.value.trim() !== "" && !/^\d+$/.test(busca.value.trim()));
  }
  function desenharGrade() {
    const bruto = busca.value.trim();
    const termo = /^\d+$/.test(bruto.replace(/^n[ºo°.]?\s*/i, "")) ? "" : semAcento(bruto);
    const lista = P.filter((p) => (categoriaAtual === "Tudo" || p.categoria === categoriaAtual) &&
      (!termo || semAcento(p.nome + " " + (p.frase || "") + " " + p.codigo).includes(termo)));
    grade.innerHTML = lista.map(cartao).join("");
    vazio.hidden = lista.length > 0;
    observarVideos(grade);
    if (typeof mostrarDestaque === "function") mostrarDestaque();
  }

  // vídeos só tocam quando aparecem na tela (economiza internet)
  const observador = "IntersectionObserver" in window ? new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else v.pause();
    }
  }, { threshold: 0.4 }) : null;
  function observarVideos(raiz) {
    if (!observador || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    raiz.querySelectorAll("video[data-src]").forEach((v) => observador.observe(v));
  }

  // ---------- som e vibração (respostas ao toque) ----------
  let audio = null;
  function tom(freq, ini, dur, vol) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + ini;
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* sem som, tudo bem */ }
  }
  const clique = () => tom(1500, 0, 0.05, 0.05);
  const dingDong = () => { tom(988, 0, 0.6, 0.16); tom(784, 0.32, 0.9, 0.16); }; // igual ao painel de senha
  const toque = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };

  // ---------- cartão grande (produto achado pelo número e último vídeo) ----------
  function cartaoGrande(p, origem, rotulo) {
    return `${rotulo ? `<p class="${origem === "destaque" ? "destaque-rotulo" : "chamado-rotulo"}">${rotulo}</p>` : ""}
    <a class="chamado-cartao" ${atributos(p, origem)}>
      ${midia(p)}
      <div class="chamado-info">
        <span class="chamado-num">Nº ${p.codigo}</span>
        <p class="chamado-nome">${esc(p.nome)}</p>
        ${p.frase ? `<p class="chamado-frase">${esc(p.frase.charAt(0) + p.frase.slice(1).toLowerCase())}</p>` : ""}
        ${p.preco ? `<span class="preco">${reais(p.preco)}</span><p class="preco-data">Preço de ${dataCurta(p.precoEm)}. Pode mudar.</p>` : ""}
        ${prova(p)}
        <span class="botao">Ver na Shopee</span>
      </div>
    </a>`;
  }
  const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tocarVideo(raiz) {
    const v = raiz.querySelector("video");
    if (v && !semMovimento()) { v.src = v.dataset.src; v.play().catch(() => {}); }
  }

  // ---------- achar pelo número ----------
  let ultimoChamado = null;
  function chamar(p, { comSom = true } = {}) {
    chamado.hidden = false;
    chamado.innerHTML = cartaoGrande(p, "numero", `Achei o nº ${p.codigo} 👇`);
    tocarVideo(chamado);
    atalhos.querySelectorAll(".atalho").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.n === String(p.codigo))));
    if (comSom && ultimoChamado !== p.codigo) { dingDong(); toque([20, 60, 30]); }
    ultimoChamado = p.codigo;
    mostrarDestaque();
    requestAnimationFrame(() => {
      const topo = chamado.getBoundingClientRect().top + scrollY - $("barra").offsetHeight - 8;
      scrollTo({ top: Math.max(0, topo), behavior: semMovimento() ? "auto" : "smooth" });
    });
  }
  function limparChamado() {
    chamado.hidden = true;
    chamado.innerHTML = "";
    ultimoChamado = null;
    mostrarDestaque();
    atalhos.querySelectorAll(".atalho").forEach((b) => b.setAttribute("aria-pressed", "false"));
  }

  // busca: só número → acha o produto; texto → filtra a lista
  let espera = null;
  busca.addEventListener("input", () => {
    clearTimeout(espera);
    const v = busca.value.trim().replace(/^n[ºo°.]?\s*/i, "");
    if (/^\d{1,4}$/.test(v)) {
      const p = porCodigo.get(v);
      const temMaior = P.some((x) => String(x.codigo).startsWith(v) && String(x.codigo) !== v);
      if (p) espera = setTimeout(() => chamar(p), temMaior ? 600 : 150);
      else limparChamado();
    } else limparChamado();
    desenharGrade();
  });

  // atalhos: os números dos vídeos mais recentes, um toque
  const recentes = P.slice(0, 6);
  atalhos.innerHTML = recentes.length
    ? `<span class="atalhos-rotulo">Vídeos novos:</span>` + recentes.map((p) => `<button type="button" class="atalho" data-n="${p.codigo}" aria-pressed="false">${p.codigo}</button>`).join("")
    : "";
  atalhos.addEventListener("click", (e) => {
    const b = e.target.closest(".atalho");
    if (!b) return;
    toque(10); clique();
    busca.value = b.dataset.n;
    desenharGrade();
    chamar(porCodigo.get(b.dataset.n));
  });

  // último vídeo em destaque
  if (P[0]) {
    destaque.innerHTML = cartaoGrande(P[0], "destaque", "Último vídeo");
    tocarVideo(destaque);
  }

  // barra ganha sombra quando a página rola
  addEventListener("scroll", () => $("barra").classList.toggle("rolou", scrollY > 60), { passive: true });

  // ---------- me surpreenda ----------
  function sortear() {
    if (!P.length) return;
    const alvo = P[Math.floor(Math.random() * P.length)];
    let n = 0;
    const giro = setInterval(() => {
      busca.value = P[Math.floor(Math.random() * P.length)].codigo;
      tom(600 + n * 40, 0, 0.04, 0.04);
      if (++n >= 12) {
        clearInterval(giro);
        busca.value = String(alvo.codigo);
        desenharGrade();
        chamar(alvo);
      }
    }, 70);
  }
  $("sorteGrande").addEventListener("click", () => { toque(10); sortear(); });

  // ---------- clique no produto: confirma antes de sair ----------
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-codigo]");
    if (!a) return;
    a.classList.add("abrindo");
    const b = a.querySelector(".botao");
    if (b) b.textContent = "Abrindo a Shopee…";
    toque(25);
  });
  // ao voltar da Shopee, o botão volta ao normal
  window.addEventListener("pageshow", () => {
    document.querySelectorAll("a.abrindo").forEach((a) => {
      a.classList.remove("abrindo");
      const b = a.querySelector(".botao");
      if (b) b.textContent = "Ver na Shopee";
    });
  });

  // ---------- link direto: ...?n=12 ou ...#12 ----------
  desenharGrade();
  const pedido = new URLSearchParams(location.search).get("n") || location.hash.replace(/\D/g, "");
  if (pedido && porCodigo.has(pedido)) { busca.value = pedido; chamar(porCodigo.get(pedido), { comSom: false }); }
})();
