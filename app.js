// Um único momento de movimento: o relatório do topo é "digitado" na primeira visita.
// Sem JavaScript, ou com a opção de reduzir movimento, ele já aparece pronto.
(function digitarRelatorio() {
  const pre = document.getElementById("relatorio");
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!pre || reduzir) return;

  // Guarda o conteúdo final (com os <span> de cor) e reconstrói caractere por caractere.
  const modelo = pre.cloneNode(true);
  const passos = [];
  (function percorrer(no, destino) {
    for (const filho of no.childNodes) {
      if (filho.nodeType === Node.TEXT_NODE) {
        passos.push({ destino, texto: filho.textContent });
      } else {
        const copia = filho.cloneNode(false);
        passos.push({ destino, elemento: copia });
        percorrer(filho, copia);
      }
    }
  })(modelo, pre);

  pre.textContent = "";
  pre.setAttribute("aria-busy", "true");
  const cursor = document.createElement("span");
  cursor.className = "cursor";
  cursor.innerHTML = "&nbsp;";

  let i = 0;
  let atual = null;
  let pos = 0;

  function proximo() {
    if (!atual) {
      if (i >= passos.length) {
        pre.append(cursor);
        pre.removeAttribute("aria-busy");
        return;
      }
      atual = passos[i++];
      pos = 0;
      if (atual.elemento) {
        atual.destino.append(atual.elemento);
        atual = null;
        return proximo();
      }
      atual.no = document.createTextNode("");
      atual.destino.append(atual.no);
    }
    // Avança alguns caracteres por quadro para a animação durar cerca de 2 segundos.
    pos = Math.min(atual.texto.length, pos + 3);
    atual.no.textContent = atual.texto.slice(0, pos);
    if (pos >= atual.texto.length) atual = null;
    requestAnimationFrame(proximo);
  }
  requestAnimationFrame(proximo);
})();

// Copiar o e-mail para a área de transferência.
document.getElementById("copiar")?.addEventListener("click", async () => {
  const estado = document.getElementById("estado");
  try {
    await navigator.clipboard.writeText("cayojosecesar@gmail.com");
    estado.textContent = "E-mail copiado.";
  } catch {
    estado.textContent = "Não foi possível copiar. Selecione o endereço acima e copie manualmente.";
  }
});
