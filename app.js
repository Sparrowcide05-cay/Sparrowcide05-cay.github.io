// Portfólio de Cayo José César Santos Cortes. JavaScript puro, sem dependências.
"use strict";

const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

/* =====================================================================
 * 1. Trilhas de circuito no topo
 *    Desenha trilhas de cobre num canvas. Pulsos de "corrente" correm por
 *    elas, o cursor acende as trilhas por perto e um clique solta uma rajada.
 * ===================================================================== */
(function trilhas() {
  const hero = $(".hero");
  const canvas = $("#trilhas");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");

  const PASSO = 26;                 // espaçamento da grade, em px
  const COR_TRILHA = "rgba(208, 138, 62, 0.16)";
  const COR_ACESA = "rgba(240, 180, 110, 0.95)";

  let largura = 0, altura = 0, dpr = 1;
  let caminhos = [];                // cada caminho: { pontos: [[x,y]...], comprimento, trechos: [...] }
  let camadaBase = null;            // canvas com as trilhas apagadas
  let camadaAcesa = null;           // canvas com as trilhas acesas (usado sob o cursor)
  let pulsos = [];
  let cursor = null;                // { x, y } ou null
  let rodando = false;
  let visivel = true;
  let ultimoPulso = 0;

  function aleatorio(min, max) { return min + Math.random() * (max - min); }

  // Gera trilhas que andam na grade com curvas de 45°, como numa placa.
  function gerar() {
    const colunas = Math.ceil(largura / PASSO) + 1;
    const linhas = Math.ceil(altura / PASSO) + 1;
    const ocupado = new Uint8Array(colunas * linhas);
    const marcar = (c, l) => { if (c >= 0 && l >= 0 && c < colunas && l < linhas) ocupado[l * colunas + c] = 1; };
    const livre = (c, l) => c >= 0 && l >= 0 && c < colunas && l < linhas && !ocupado[l * colunas + c];

    const direcoes = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    const total = Math.round((colunas * linhas) / 28);
    caminhos = [];

    for (let t = 0; t < total; t++) {
      let c = Math.floor(Math.random() * colunas);
      let l = Math.floor(Math.random() * linhas);
      if (!livre(c, l)) continue;
      let d = Math.floor(Math.random() * 4) * 2;      // começa reto (horizontal ou vertical)
      const pontos = [[c, l]];
      marcar(c, l);
      const passos = Math.floor(aleatorio(4, 16));
      for (let p = 0; p < passos; p++) {
        if (Math.random() < 0.22) d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8; // curva de 45°
        const [dc, dl] = direcoes[d];
        const nc = c + dc, nl = l + dl;
        if (!livre(nc, nl)) break;
        c = nc; l = nl;
        marcar(c, l);
        pontos.push([c, l]);
      }
      if (pontos.length < 3) continue;
      const px = pontos.map(([pc, pl]) => [pc * PASSO, pl * PASSO]);
      let comprimento = 0;
      const trechos = [];
      for (let i = 1; i < px.length; i++) {
        const dx = px[i][0] - px[i - 1][0], dy = px[i][1] - px[i - 1][1];
        const tam = Math.hypot(dx, dy);
        trechos.push({ inicio: comprimento, tam });
        comprimento += tam;
      }
      caminhos.push({ pontos: px, comprimento, trechos });
    }
  }

  function desenharTrilhas(alvo, cor, larguraLinha, corVia) {
    const c = alvo.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = cor;
    c.lineWidth = larguraLinha;
    for (const cam of caminhos) {
      c.beginPath();
      cam.pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
    // vias (furos metalizados) nas pontas
    c.lineWidth = 1.6;
    c.strokeStyle = corVia;
    for (const cam of caminhos) {
      for (const [x, y] of [cam.pontos[0], cam.pontos[cam.pontos.length - 1]]) {
        c.beginPath();
        c.arc(x, y, 3.6, 0, Math.PI * 2);
        c.stroke();
      }
    }
  }

  function novaCamada() {
    const camada = document.createElement("canvas");
    camada.width = Math.round(largura * dpr);
    camada.height = Math.round(altura * dpr);
    return camada;
  }

  function redimensionar() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    largura = r.width;
    altura = r.height;
    canvas.width = Math.round(largura * dpr);
    canvas.height = Math.round(altura * dpr);
    gerar();
    camadaBase = novaCamada();
    desenharTrilhas(camadaBase, COR_TRILHA, 1.6, "rgba(208, 138, 62, 0.28)");
    camadaAcesa = novaCamada();
    desenharTrilhas(camadaAcesa, "rgba(232, 168, 101, 0.75)", 1.8, "rgba(240, 190, 130, 0.9)");
    pulsos = [];
    quadro(performance.now(), true);
  }

  function pontoEm(cam, distancia) {
    for (let i = 0; i < cam.trechos.length; i++) {
      const t = cam.trechos[i];
      if (distancia <= t.inicio + t.tam) {
        const f = (distancia - t.inicio) / t.tam;
        const [x0, y0] = cam.pontos[i], [x1, y1] = cam.pontos[i + 1];
        return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
      }
    }
    return cam.pontos[cam.pontos.length - 1];
  }

  function soltarPulso(cam) {
    if (!cam) cam = caminhos[Math.floor(Math.random() * caminhos.length)];
    if (!cam) return;
    pulsos.push({ cam, pos: 0, velocidade: aleatorio(140, 260), cauda: aleatorio(36, 70) });
  }

  // Encontra as trilhas mais perto de um ponto (para o clique).
  function trilhasPerto(x, y, quantas) {
    return caminhos
      .map((cam) => {
        const [ax, ay] = cam.pontos[0];
        return { cam, d: Math.hypot(ax - x, ay - y) };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, quantas)
      .map((o) => o.cam);
  }

  let anterior = performance.now();
  function quadro(agora, unico = false) {
    const dt = Math.min((agora - anterior) / 1000, 0.05);
    anterior = agora;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (camadaBase) ctx.drawImage(camadaBase, 0, 0);

    // Luz do cursor: recorta a camada acesa num círculo com borda suave.
    if (cursor && camadaAcesa) {
      const raio = 170;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = ctx.createRadialGradient(cursor.x, cursor.y, 0, cursor.x, cursor.y, raio);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath();
      ctx.arc(cursor.x, cursor.y, raio, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(camadaAcesa, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      const borda = ctx.createRadialGradient(cursor.x, cursor.y, raio * 0.35, cursor.x, cursor.y, raio);
      borda.addColorStop(0, "rgba(0,0,0,0)");
      borda.addColorStop(1, "rgba(0,0,0,1)");
      ctx.fillStyle = borda;
      ctx.fillRect(cursor.x - raio, cursor.y - raio, raio * 2, raio * 2);
      ctx.restore();
      // repõe o fundo apagado que o destination-out removeu
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.drawImage(camadaBase, 0, 0);
      ctx.restore();
    }

    if (!unico && !reduzirMovimento) {
      // Novos pulsos de tempos em tempos; mais frequentes com o cursor por perto.
      const intervalo = cursor ? 140 : 420;
      if (agora - ultimoPulso > intervalo && pulsos.length < 26) {
        ultimoPulso = agora;
        soltarPulso(cursor ? trilhasPerto(cursor.x, cursor.y, 8)[Math.floor(Math.random() * 8)] : null);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      for (const p of pulsos) {
        p.pos += p.velocidade * dt;
        const fim = Math.min(p.pos, p.cam.comprimento);
        const inicio = Math.max(0, p.pos - p.cauda);
        if (inicio >= p.cam.comprimento) { p.morto = true; continue; }
        // desenha a cauda em alguns pedaços, cada vez mais forte
        const pedacos = 6;
        for (let k = 0; k < pedacos; k++) {
          const a = inicio + ((fim - inicio) * k) / pedacos;
          const b = inicio + ((fim - inicio) * (k + 1)) / pedacos;
          const [x0, y0] = pontoEm(p.cam, a);
          const [x1, y1] = pontoEm(p.cam, b);
          ctx.globalAlpha = (k + 1) / pedacos;
          ctx.strokeStyle = COR_ACESA;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        // ponto brilhante na frente
        const [hx, hy] = pontoEm(p.cam, fim);
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255, 220, 170, 0.95)";
        ctx.beginPath();
        ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(hx, hy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      pulsos = pulsos.filter((p) => !p.morto);
    }

    if (!unico && rodando) requestAnimationFrame(quadro);
  }

  function atualizarExecucao() {
    const deveRodar = visivel && !document.hidden;
    if (deveRodar && !rodando) {
      rodando = true;
      anterior = performance.now();
      requestAnimationFrame(quadro);
    } else if (!deveRodar) {
      rodando = false;
    }
  }

  // Eventos
  let timerResize;
  window.addEventListener("resize", () => {
    clearTimeout(timerResize);
    timerResize = setTimeout(redimensionar, 150);
  });
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    cursor = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (reduzirMovimento) quadro(performance.now(), true);
  });
  hero.addEventListener("pointerleave", () => {
    cursor = null;
    if (reduzirMovimento) quadro(performance.now(), true);
  });
  hero.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, input, .terminal")) return;
    const r = hero.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    cursor = { x, y };
    if (reduzirMovimento) { quadro(performance.now(), true); return; }
    for (const cam of trilhasPerto(x, y, 12)) soltarPulso(cam);
  });
  new IntersectionObserver((entradas) => {
    visivel = entradas[0].isIntersecting;
    if (!reduzirMovimento) atualizarExecucao();
  }).observe(hero);
  document.addEventListener("visibilitychange", () => { if (!reduzirMovimento) atualizarExecucao(); });

  redimensionar();
  if (!reduzirMovimento) atualizarExecucao();
})();

/* =====================================================================
 * 2. Terminal interativo
 * ===================================================================== */
const terminal = (function () {
  const saida = $("#saida");
  const form = $("#form-terminal");
  const entrada = $("#comando");
  if (!saida || !form) return { executar() {} };

  const historico = [];
  let posHistorico = 0;
  let fila = Promise.resolve();

  // Cria uma linha a partir de pedaços: texto simples, [texto, classe],
  // { link, texto } ou { cmd, texto } (botão que roda um comando).
  function criarLinha(pedacos) {
    const linha = document.createElement("div");
    for (const p of [].concat(pedacos)) {
      if (typeof p === "string") linha.append(p);
      else if (Array.isArray(p)) {
        const s = document.createElement("span");
        s.className = p[1];
        s.textContent = p[0];
        linha.append(s);
      } else if (p.link) {
        const a = document.createElement("a");
        a.href = p.link;
        a.textContent = p.texto;
        if (/^https?:/.test(p.link)) { a.target = "_blank"; a.rel = "noopener"; }
        linha.append(a);
      } else if (p.cmd) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "link-cmd";
        b.textContent = p.texto || p.cmd;
        b.addEventListener("click", () => executar(p.cmd));
        linha.append(b);
      }
    }
    if (!linha.childNodes.length) linha.append(" ");
    return linha;
  }

  const esperar = (ms) => new Promise((r) => setTimeout(r, reduzirMovimento ? 0 : ms));

  async function imprimir(linhas, atraso = 0) {
    for (const l of linhas) {
      saida.append(criarLinha(l));
      saida.scrollTop = saida.scrollHeight;
      if (atraso) await esperar(atraso);
    }
  }

  function resumoInicial() {
    return [
      [["▌ Trabalho", "sec"]],
      " Técnico certificado Samsung",
      " Global Express, desde 03/2023",
      "",
      [["▌ Formação", "sec"]],
      " Ciência da Computação · UNA (cursando)",
      " Técnico em Redes · IFTM",
      "",
      [["▌ Linguagens", "sec"]],
      " Rust  Java  C#  PHP  JavaScript",
      "",
      [["▌ Diagnóstico", "sec"]],
      [" ", ["[OK]", "ok"], " Aberto a oportunidades em desenvolvimento e suporte"],
      "",
      [["Digite ", "fraco"], { cmd: "ajuda" }, [" ou toque num comando abaixo.", "fraco"]],
    ];
  }

  // Lê o que o navegador sabe sobre o aparelho, como o pcdiag faria.
  function diagnosticarAparelho() {
    const n = navigator;
    const ua = n.userAgent || "";
    const sistema =
      /Android/i.test(ua) ? "Android" :
      /iPhone|iPad|iPod/i.test(ua) ? "iOS / iPadOS" :
      /Windows/i.test(ua) ? "Windows" :
      /Mac OS X/i.test(ua) ? "macOS" :
      /Linux/i.test(ua) ? "Linux" : "desconhecido";
    const navegador =
      /Edg\//.test(ua) ? "Edge" :
      /OPR\//.test(ua) ? "Opera" :
      /SamsungBrowser/.test(ua) ? "Samsung Internet" :
      /Firefox\//.test(ua) ? "Firefox" :
      /Chrome\//.test(ua) ? "Chrome" :
      /Safari\//.test(ua) ? "Safari" : "desconhecido";
    const nucleos = n.hardwareConcurrency;
    const memoria = n.deviceMemory;
    const tela = `${screen.width}×${screen.height} · densidade ${window.devicePixelRatio || 1}x`;
    const conexao = n.connection && n.connection.effectiveType;
    const toque = n.maxTouchPoints > 0;

    const alertas = [];
    if (nucleos && nucleos <= 2) alertas.push([" ", ["[ATENÇÃO]", "alerta"], ` Só ${nucleos} threads: abas pesadas podem travar.`]);
    if (memoria && memoria <= 2) alertas.push([" ", ["[ATENÇÃO]", "alerta"], ` Cerca de ${memoria} GB de RAM informados pelo navegador.`]);
    if (conexao && /2g/.test(conexao)) alertas.push([" ", ["[ATENÇÃO]", "alerta"], " Conexão lenta detectada."]);
    if (!alertas.length) alertas.push([" ", ["[OK]", "ok"], " Nenhum problema encontrado. Aparelho em boa forma."]);

    return [
      [["▌ Sistema", "sec"]],
      ` ${sistema} · ${navegador}${toque ? " · tela de toque" : ""}`,
      "",
      [["▌ Processador", "sec"]],
      ` ${nucleos ? nucleos + " threads lógicas" : "não informado pelo navegador"}`,
      "",
      [["▌ Memória", "sec"]],
      ` ${memoria ? "cerca de " + memoria + " GB" : "não informada pelo navegador"}`,
      "",
      [["▌ Tela", "sec"]],
      ` ${tela}`,
      ...(conexao ? ["", [["▌ Rede", "sec"]], ` conexão do tipo ${conexao}`] : []),
      "",
      [["▌ Diagnóstico", "sec"]],
      ...alertas,
      "",
      [["Os dados ficam só no seu navegador. O pcdiag de verdade lê discos e temperaturas: ", "fraco"],
        { link: "https://github.com/Sparrowcide05-cay/pcdiag", texto: "ver no GitHub" }],
    ];
  }

  const comandos = {
    ajuda: {
      desc: "lista os comandos",
      run: () => imprimir([
        "Comandos disponíveis:",
        ...Object.entries(comandos).map(([nome, c]) => [" ", { cmd: nome }, ["  " + " ".repeat(Math.max(0, 9 - nome.length)) + c.desc, "fraco"]]),
      ]),
    },
    sobre: {
      desc: "quem sou eu",
      run: () => imprimir([
        "Cayo José César Santos Cortes, de Uberlândia/MG.",
        "Técnico certificado Samsung na Global Express desde 2023,",
        "estudante de Ciência da Computação na UNA e técnico em Redes pelo IFTM.",
        "Gosto de sistemas, recompilação e de entender por que as coisas quebram.",
      ], 60),
    },
    projetos: {
      desc: "meus projetos",
      run: () => imprimir([
        [{ link: "#p-ordens", texto: "ordens-servico-api" }, ["  API e painel de OS em Java 21", "fraco"]],
        [{ link: "#p-pcdiag", texto: "pcdiag" }, ["              diagnóstico de PCs em Rust", "fraco"]],
        [{ link: "#p-tauri", texto: "tauritavern-ptbr" }, ["    fork com correções para Android", "fraco"]],
        [{ link: "#p-site", texto: "este site" }, ["           HTML, CSS e JS puros", "fraco"]],
      ], 60),
    },
    pcdiag: {
      desc: "diagnostica o seu aparelho",
      run: async () => {
        await imprimir([[["Lendo informações do navegador", "fraco"]]]);
        for (let i = 0; i < 3; i++) { await esperar(220); saida.lastChild.append("."); }
        await esperar(200);
        await imprimir(diagnosticarAparelho(), 45);
      },
    },
    habilidades: {
      desc: "linguagens e ferramentas",
      run: () => imprimir([
        [["Linguagens  ", "sec"], "Rust, Java, C#, PHP, JavaScript, HTML/CSS"],
        [["Ferramentas ", "sec"], "Git, GitHub Actions, Maven, Docker, Claude"],
        [["Infra       ", "sec"], "redes, Windows e Linux"],
        [["Hardware    ", "sec"], "reparo de PCs e celulares, eletrônica"],
      ], 50),
    },
    contato: {
      desc: "como falar comigo",
      run: () => imprimir([
        ["E-mail: ", { link: "mailto:cayojosecesar@gmail.com", texto: "cayojosecesar@gmail.com" }],
        ["GitHub: ", { link: "https://github.com/Sparrowcide05-cay", texto: "github.com/Sparrowcide05-cay" }],
      ]),
    },
    limpar: { desc: "limpa a tela", run: async () => { saida.textContent = ""; } },
  };
  const apelidos = { help: "ajuda", clear: "limpar", cls: "limpar", about: "sobre", contact: "contato", projects: "projetos", skills: "habilidades" };

  function executar(texto) {
    const bruto = String(texto || "").trim();
    fila = fila.then(async () => {
      if (!bruto) return;
      historico.push(bruto);
      posHistorico = historico.length;
      await imprimir([[["$ " + bruto, "eco"]]]);
      const nome = bruto.toLowerCase().split(/\s+/)[0];
      const cmd = comandos[nome] || comandos[apelidos[nome]];
      if (cmd) await cmd.run();
      else if (nome === "sudo") await imprimir([[["Permissão negada. Mas boa tentativa.", "erro"]]]);
      else await imprimir([[[`comando não encontrado: ${nome}. `, "erro"], "Digite ", { cmd: "ajuda" }, "."]]);
      await imprimir([""]);
    });
    return fila;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    executar(entrada.value);
    entrada.value = "";
  });
  entrada.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && historico.length) {
      e.preventDefault();
      posHistorico = Math.max(0, posHistorico - 1);
      entrada.value = historico[posHistorico];
    } else if (e.key === "ArrowDown" && historico.length) {
      e.preventDefault();
      posHistorico = Math.min(historico.length, posHistorico + 1);
      entrada.value = historico[posHistorico] || "";
    } else if (e.key === "Tab" && entrada.value) {
      const opcoes = Object.keys(comandos).filter((c) => c.startsWith(entrada.value.toLowerCase()));
      if (opcoes.length === 1) { e.preventDefault(); entrada.value = opcoes[0]; }
    }
  });
  $$("[data-cmd]").forEach((b) =>
    b.addEventListener("click", () => {
      const fora = !b.closest(".terminal");
      if (fora) $(".terminal").scrollIntoView({ behavior: reduzirMovimento ? "auto" : "smooth", block: "center" });
      executar(b.dataset.cmd);
    })
  );

  fila = fila.then(() => imprimir(resumoInicial(), 70));
  return { executar };
})();

/* =====================================================================
 * 3. Abas (padrão WAI-ARIA: setas trocam de aba)
 * ===================================================================== */
$$('[role="tablist"]').forEach((lista) => {
  const abas = $$('[role="tab"]', lista);
  function selecionar(aba, focar) {
    abas.forEach((a) => {
      const ativa = a === aba;
      a.setAttribute("aria-selected", String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      document.getElementById(a.getAttribute("aria-controls")).hidden = !ativa;
    });
    if (focar) aba.focus();
  }
  abas.forEach((aba, i) => {
    aba.addEventListener("click", () => selecionar(aba));
    aba.addEventListener("keydown", (e) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (passo) { e.preventDefault(); selecionar(abas[(i + passo + abas.length) % abas.length], true); }
      if (e.key === "Home") { e.preventDefault(); selecionar(abas[0], true); }
      if (e.key === "End") { e.preventDefault(); selecionar(abas[abas.length - 1], true); }
    });
  });
});

/* =====================================================================
 * 4. Demonstração do fluxo da OS (mesmas regras da API em Java)
 * ===================================================================== */
(function fluxo() {
  const lista = $("#fluxo-etapas");
  if (!lista) return;
  const msg = $("#fluxo-msg");
  const hist = $("#fluxo-historico");
  const botaoOrc = $("#fluxo-orcamento");

  const ROTULO = {
    ABERTA: "Aberta", EM_ANALISE: "Em análise", AGUARDANDO_APROVACAO: "Aguardando aprovação",
    AGUARDANDO_PECA: "Aguardando peça", EM_REPARO: "Em reparo", PRONTA: "Pronta",
    ENTREGUE: "Entregue", CANCELADA: "Cancelada",
  };
  const PROXIMOS = {
    ABERTA: ["EM_ANALISE", "CANCELADA"],
    EM_ANALISE: ["AGUARDANDO_APROVACAO", "CANCELADA"],
    AGUARDANDO_APROVACAO: ["EM_REPARO", "AGUARDANDO_PECA", "CANCELADA"],
    AGUARDANDO_PECA: ["EM_REPARO", "CANCELADA"],
    EM_REPARO: ["PRONTA", "AGUARDANDO_PECA", "CANCELADA"],
    PRONTA: ["ENTREGUE", "CANCELADA"],
    ENTREGUE: [], CANCELADA: [],
  };
  const ORCAVEL = ["ABERTA", "EM_ANALISE", "AGUARDANDO_APROVACAO"];
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  let estado;

  function reiniciar() {
    estado = { atual: "ABERTA", orcamento: false, passou: new Set(["ABERTA"]), historico: [] };
    registrar("OS aberta");
    mensagem("Clique em uma etapa para mover a OS. Tente pular etapas para ver a validação.");
    desenhar();
  }

  function registrar(texto) {
    estado.historico.unshift({ quando: new Date(), texto });
  }

  function mensagem(texto, tipo = "") {
    msg.textContent = texto;
    msg.className = "fluxo-msg" + (tipo ? " " + tipo : "");
  }

  function desenhar() {
    lista.textContent = "";
    for (const s of Object.keys(ROTULO)) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = ROTULO[s];
      b.dataset.status = s;
      if (s === estado.atual) b.setAttribute("aria-current", "step");
      else if (PROXIMOS[estado.atual].includes(s)) b.classList.add("proxima");
      else if (estado.passou.has(s)) b.classList.add("feita");
      b.addEventListener("click", () => mover(s, b));
      li.append(b);
      lista.append(li);
    }
    botaoOrc.disabled = estado.orcamento || !ORCAVEL.includes(estado.atual);
    botaoOrc.textContent = estado.orcamento ? "Orçamento registrado: R$ 890,00" : "Registrar orçamento de R$ 890,00";
    hist.textContent = "";
    for (const h of estado.historico) {
      const li = document.createElement("li");
      const t = document.createElement("time");
      t.textContent = hora.format(h.quando);
      li.append(t, h.texto);
      hist.append(li);
    }
  }

  function recusar(botao, texto) {
    mensagem(texto, "erro");
    if (botao) {
      botao.classList.remove("recusada");
      void botao.offsetWidth; // reinicia a animação
      botao.classList.add("recusada");
    }
  }

  function mover(destino, botao) {
    const atual = estado.atual;
    if (destino === atual) return mensagem(`A OS já está em "${ROTULO[atual]}".`);
    if (!PROXIMOS[atual].includes(destino)) {
      const permitidos = PROXIMOS[atual].map((s) => ROTULO[s]).join(", ") || "nenhuma (OS finalizada)";
      return recusar(botao, `Não é possível passar de "${ROTULO[atual]}" para "${ROTULO[destino]}". Permitidas: ${permitidos}.`);
    }
    if (destino === "AGUARDANDO_APROVACAO" && !estado.orcamento) {
      return recusar(botao, "Informe o orçamento antes de enviar para aprovação.");
    }
    estado.atual = destino;
    estado.passou.add(destino);
    registrar(ROTULO[destino]);
    mensagem(destino === "ENTREGUE" ? "Aparelho entregue. OS finalizada." : `OS movida para "${ROTULO[destino]}".`, "ok");
    desenhar();
    const novo = lista.querySelector(`[data-status="${destino}"]`);
    if (botao === document.activeElement && novo) novo.focus();
  }

  botaoOrc.addEventListener("click", () => {
    if (!ORCAVEL.includes(estado.atual)) return;
    estado.orcamento = true;
    registrar("Orçamento: R$ 890,00 (troca de tela)");
    mensagem("Orçamento registrado. Agora a OS pode ir para aprovação.", "ok");
    desenhar();
  });
  $("#fluxo-reiniciar").addEventListener("click", reiniciar);
  reiniciar();
})();

/* =====================================================================
 * 5. Data da última atualização de cada repositório (API pública do GitHub)
 * ===================================================================== */
(function atualizacoes() {
  const alvos = $$("[data-repo]");
  if (!alvos.length || !window.fetch) return;
  const relativo = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

  function texto(iso) {
    const seg = (new Date(iso) - Date.now()) / 1000;
    const unidades = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [u, s] of unidades) if (Math.abs(seg) >= s) return relativo.format(Math.round(seg / s), u);
    return "agora mesmo";
  }

  function ler(repo) { try { return JSON.parse(sessionStorage.getItem("repo:" + repo)); } catch { return null; } }
  function guardar(repo, dado) { try { sessionStorage.setItem("repo:" + repo, JSON.stringify(dado)); } catch { /* sem armazenamento */ } }

  alvos.forEach(async (el) => {
    const repo = el.dataset.repo;
    let dado = ler(repo);
    if (!dado) {
      try {
        const r = await fetch(`https://api.github.com/repos/Sparrowcide05-cay/${repo}`);
        if (!r.ok) return;
        const j = await r.json();
        dado = { pushed_at: j.pushed_at, language: j.language };
        guardar(repo, dado);
      } catch { return; }
    }
    if (dado && dado.pushed_at) {
      el.textContent = `Atualizado ${texto(dado.pushed_at)}${dado.language ? " · " + dado.language : ""}`;
    }
  });
})();

/* =====================================================================
 * 6. Barra do topo: fica sólida ao rolar e marca a seção atual
 * ===================================================================== */
(function barra() {
  const el = $("#barra");
  const hero = $(".hero");
  new IntersectionObserver(([e]) => el.classList.toggle("solida", !e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" }).observe(hero);

  const links = $$(".barra nav a");
  const secoes = links.map((a) => document.querySelector(a.getAttribute("href")));
  const obs = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => {
          if (a.getAttribute("href") === "#" + e.target.id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      }
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  secoes.forEach((s) => s && obs.observe(s));
})();

/* =====================================================================
 * 7. Copiar e-mail
 * ===================================================================== */
$("#copiar")?.addEventListener("click", async () => {
  const estado = $("#estado");
  try {
    await navigator.clipboard.writeText("cayojosecesar@gmail.com");
    estado.textContent = "E-mail copiado.";
  } catch {
    estado.textContent = "Não foi possível copiar. Selecione o endereço acima e copie manualmente.";
  }
});

// Em telas de toque, a dica fala só de tocar.
if (window.matchMedia("(pointer: coarse)").matches) {
  const dica = $("#dica-trilhas");
  if (dica) dica.textContent = "Toque no fundo para ligar as trilhas.";
}
