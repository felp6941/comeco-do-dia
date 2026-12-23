# Começo do Dia

Extensão para o Chrome que troca a bagunça de abas de ontem por um painel simples para começar o dia.

## O que ela faz

- Abre um painel quando o navegador inicia
- Guarda as abas abertas em uma lista e fecha todas com um clique
- Diz se o tempo está bom para almoçar fora
- Mostra as notícias do dia: principais, tecnologia e jogos
- Organiza seus sites favoritos por categoria
- Sugere favoritos com base nos sites que você mais visita

## Como instalar

1. Baixe este projeto e extraia a pasta.
2. Abra `chrome://extensions`.
3. Ative o **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e escolha a pasta que contém o `manifest.json`.

## Permissões

| Permissão | Para que serve |
| --- | --- |
| `storage` | Salvar favoritos, cidade e abas guardadas |
| `tabs` | Listar, guardar e fechar as abas |
| `topSites` | Sugerir os sites mais visitados |
| `news.google.com` | Carregar as notícias |

## Privacidade

Favoritos, abas e prioridade ficam só no navegador. A extensão não tem servidor próprio. A busca de cidade e as coordenadas dela são enviadas ao Open-Meteo, e as notícias são pedidas ao Google Notícias.

## Limites conhecidos

- Guardar uma aba salva o título e o endereço, não textos digitados em formulários.
- Abas fixadas, anônimas e páginas internas do navegador não são fechadas.

## Licença

MIT
