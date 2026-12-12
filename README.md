# Sparrowcide05-cay.github.io

Meu site-portfólio, publicado em **https://sparrowcide05-cay.github.io**.

Feito com HTML, CSS e JavaScript puros, sem frameworks e sem etapa de build: o
GitHub Pages serve os arquivos como estão.

- **Visual:** cores de placa de circuito (máscara de solda verde e trilhas de cobre), uma referência ao meu trabalho na bancada de reparo.
- **Trilhas de circuito:** desenhadas num `<canvas>`, com pulsos de "corrente", luz que segue o cursor e rajada ao clicar. A animação pausa quando sai da tela ou a aba fica em segundo plano.
- **Terminal de verdade:** aceita comandos (`ajuda`, `sobre`, `projetos`, `pcdiag`, `contato`...), tem histórico com as setas e autocompletar com Tab. O `pcdiag` diagnostica o aparelho de quem visita, sem enviar nada para lugar nenhum.
- **Demonstrações dos projetos:** o fluxo de ordens de serviço segue as mesmas regras da API em Java (tente pular etapas), e as saídas do pcdiag aparecem em abas Texto, Markdown e JSON.
- **Dados ao vivo:** a data da última atualização de cada repositório vem da API pública do GitHub.
- **Acessibilidade:** navegação por teclado, link para pular ao conteúdo e respeito à opção de reduzir animações.
- **Fontes locais:** Archivo e JetBrains Mono (licença OFL, em `fontes/`), sem depender de serviços externos.

## Rodar localmente

```bash
python3 -m http.server
# abra http://localhost:8000
```

## Licença

Código sob a licença MIT. Os textos e as imagens são meus.
