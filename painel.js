const $ = (id) => document.getElementById(id);
const CATEGORIAS = ["Trabalho", "Notícias", "Jogos", "Outros"];
const FIM = "hl=pt-BR&gl=BR&ceid=BR:pt-419";
const TEMAS = {
  "Principais": `https://news.google.com/rss?${FIM}`,
  "Tecnologia": `https://news.google.com/rss/search?q=tecnologia+when:1d&${FIM}`,
  "Jogos": `https://news.google.com/rss/search?q=videogame+when:1d&${FIM}`
};

const ler = async (chave, padrao) => (await chrome.storage.local.get(chave))[chave] ?? padrao;
const salvar = (chave, valor) => chrome.storage.local.set({ [chave]: valor });
const ehWeb = (url) => /^https?:\/\//i.test(url || "");
const hojeTexto = () => new Date().toLocaleDateString("pt-BR");

// Cria elementos sempre com textContent, para nenhum texto externo virar HTML.
function criar(tag, texto, classe) {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}
function botao(texto, aoClicar, classe, rotulo) {
  const b = criar("button", texto, classe);
  b.type = "button";
  if (rotulo) b.setAttribute("aria-label", rotulo);
  b.addEventListener("click", aoClicar);
  return b;
}
function link(texto, url) {
  const a = criar("a", texto);
  if (ehWeb(url)) a.href = url;
  a.title = texto;
  return a;
}
async function buscar(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`Erro ${r.status}`);
  return r;
}

/* Cabeçalho */
async function iniciarCabecalho() {
  const agora = new Date();
  const h = agora.getHours();
  $("saudacao").textContent = h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  $("data").textContent = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const p = await ler("prioridade", {});
  if (p.dia === hojeTexto()) $("prioridade").value = p.texto;
  $("prioridade").addEventListener("input", (e) => salvar("prioridade", { dia: hojeTexto(), texto: e.target.value }));
}

/* Abas: fixadas, anônimas e páginas internas do navegador nunca são fechadas. */
async function abasParaGuardar() {
  return (await chrome.tabs.query({})).filter((t) => ehWeb(t.url) && !t.pinned && !t.incognito);
}
async function contarAbas() {
  const n = (await abasParaGuardar()).length;
  $("abas-texto").textContent = n === 0
    ? "Nenhuma aba pendente."
    : `${n} ${n === 1 ? "aba" : "abas"}. Guarde a lista aqui e comece com o navegador limpo.`;
  $("guardar").disabled = n === 0;
}
async function guardarAbas() {
  $("guardar").disabled = true;
  try {
    const abas = await abasParaGuardar();
    if (abas.length === 0) return;
    const grupo = { id: crypto.randomUUID(), quando: Date.now(), abas: abas.map((t) => ({ titulo: t.title || t.url, url: t.url })) };
    // Primeiro salva, depois fecha: se algo falhar, nada se perde.
    await salvar("guardadas", [grupo, ...(await ler("guardadas", []))]);
    await chrome.tabs.remove(abas.map((t) => t.id));
    $("abas-aviso").textContent = "Pronto. As abas estão na lista abaixo.";
  } catch {
    $("abas-aviso").textContent = "Não foi possível fechar todas as abas. Confira a lista antes de tentar de novo.";
  }
  await mostrarGuardadas();
  await contarAbas();
}
async function mostrarGuardadas() {
  const grupos = await ler("guardadas", []);
  $("guardadas").replaceChildren(...grupos.map((g, i) => {
    const d = criar("details");
    d.open = i === 0;
    const quando = new Date(g.quando).toLocaleString("pt-BR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    const lista = criar("ul", "", "links");
    for (const a of g.abas) {
      const li = criar("li");
      li.append(link(a.titulo, a.url));
      lista.append(li);
    }
    const abrir = botao("Abrir todas", async () => {
      for (const a of g.abas) await chrome.tabs.create({ url: a.url, active: false });
    }, "discreto");
    const apagar = botao("Apagar lista", async () => {
      if (apagar.dataset.certeza) {
        await salvar("guardadas", (await ler("guardadas", [])).filter((x) => x.id !== g.id));
        await mostrarGuardadas();
      } else {
        apagar.dataset.certeza = "1";
        apagar.textContent = "Apagar mesmo?";
      }
    }, "discreto");
    d.append(criar("summary", `${quando} (${g.abas.length})`), lista, abrir, apagar);
    return d;
  }));
}

/* Clima */
function avaliarAlmoco(d) {
  // Depois das 14h, mostra o almoço de amanhã.
  const amanha = Number(d.current.time.slice(11, 13)) >= 14;
  const dia = d.daily.time[amanha ? 1 : 0];
  const idx = d.hourly.time.flatMap((t, i) => (t === `${dia}T12:00` || t === `${dia}T13:00` ? [i] : []));
  const max = (campo) => Math.max(...idx.map((i) => d.hourly[campo][i] ?? 0));
  const chuva = max("precipitation_probability");
  const sensacao = Math.round(max("apparent_temperature"));
  const temporal = max("weather_code") >= 95;
  let texto = "Bom para almoçar fora";
  if (temporal) texto = "Risco de temporal: almoce por perto";
  else if (chuva >= 60) texto = "Deve chover: almoce por perto";
  else if (chuva >= 30) texto = "Dá para sair, mas leve guarda-chuva";
  else if (sensacao >= 34) texto = "Sem chuva, mas muito quente";
  else if (sensacao <= 12) texto = "Dá para sair, mas leve um casaco";
  return { texto, chuva, sensacao, quando: amanha ? "Amanhã" : "Hoje" };
}
async function mostrarClima() {
  const c = await ler("cidade", null);
  $("form-cidade").hidden = Boolean(c);
  if (!c) return $("clima").replaceChildren(criar("p", "Informe sua cidade para saber se dá para almoçar fora.", "menor"));
  const trocar = botao("Trocar cidade", () => { $("form-cidade").hidden = false; $("cidade").focus(); }, "discreto");
  $("clima").replaceChildren(criar("p", "Carregando…", "menor"));
  try {
    const q = new URLSearchParams({
      latitude: c.lat, longitude: c.lon, timezone: "auto", forecast_days: 2,
      current: "temperature_2m", daily: "temperature_2m_max",
      hourly: "apparent_temperature,precipitation_probability,weather_code"
    });
    const d = await (await buscar(`https://api.open-meteo.com/v1/forecast?${q}`)).json();
    const a = avaliarAlmoco(d);
    $("clima").replaceChildren(
      criar("p", a.texto, "veredito"),
      criar("p", `${a.quando}, das 12h às 14h: sensação de até ${a.sensacao} °C e ${a.chuva}% de chance de chuva.`),
      criar("p", `Agora em ${c.nome}: ${Math.round(d.current.temperature_2m)} °C`, "menor"), trocar);
  } catch {
    $("clima").replaceChildren(criar("p", "Não foi possível carregar o clima."), botao("Tentar de novo", mostrarClima), trocar);
  }
}
async function buscarCidade(e) {
  e.preventDefault();
  try {
    const q = new URLSearchParams({ name: $("cidade").value.trim(), count: 5, language: "pt" });
    const { results = [] } = await (await buscar(`https://geocoding-api.open-meteo.com/v1/search?${q}`)).json();
    $("cidades").replaceChildren(...(results.length
      ? results.map((r) => botao([r.name, r.admin1, r.country].filter(Boolean).join(", "), async () => {
          await salvar("cidade", { nome: r.name, lat: r.latitude, lon: r.longitude });
          $("cidades").replaceChildren();
          $("cidade").value = "";
          await mostrarClima();
        }))
      : [criar("p", "Cidade não encontrada. Tente só o nome, sem o estado.", "menor")]));
  } catch {
    $("cidades").replaceChildren(criar("p", "Não foi possível buscar a cidade. Tente de novo.", "menor"));
  }
}

/* Notícias */
let pedido = 0;
async function mostrarNoticias(tema) {
  const meu = ++pedido;
  $("temas").replaceChildren(...Object.keys(TEMAS).map((t) => {
    const b = botao(t, () => { salvar("tema", t); mostrarNoticias(t); });
    b.setAttribute("aria-pressed", String(t === tema));
    return b;
  }));
  $("noticias").replaceChildren(criar("li", "Carregando…", "menor"));
  let itens;
  try {
    const xml = new DOMParser().parseFromString(await (await buscar(TEMAS[tema])).text(), "text/xml");
    itens = [...xml.querySelectorAll("item")].slice(0, 8).map((i) => {
      const campo = (n) => i.querySelector(n)?.textContent.trim() || "";
      const fonte = campo("source");
      const titulo = campo("title");
      const li = criar("li");
      const hora = new Date(campo("pubDate"));
      const quando = isNaN(hora) ? "" : hora.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      li.append(
        link(fonte && titulo.endsWith(` - ${fonte}`) ? titulo.slice(0, -fonte.length - 3) : titulo, campo("link")),
        criar("span", [fonte, quando].filter(Boolean).join(", "), "menor"));
      return li;
    });
    if (itens.length === 0) throw new Error("Sem notícias");
  } catch {
    const li = criar("li", "Não foi possível carregar as notícias. ");
    li.append(botao("Tentar de novo", () => mostrarNoticias(tema)));
    itens = [li];
  }
  // Ignora respostas atrasadas de um tema que já foi trocado.
  if (meu === pedido) $("noticias").replaceChildren(...itens);
}

/* Favoritos e sugestões */
async function mostrarFavoritos() {
  const favs = await ler("favoritos", []);
  const partes = CATEGORIAS.flatMap((c) => {
    const daqui = favs.filter((f) => f.categoria === c);
    if (daqui.length === 0) return [];
    const ul = criar("ul", "", "links");
    for (const f of daqui) {
      const li = criar("li");
      li.append(link(f.nome, f.url), botao("Remover", async () => {
        await salvar("favoritos", (await ler("favoritos", [])).filter((x) => x.url !== f.url));
        await mostrarFavoritos();
      }, "discreto", `Remover ${f.nome}`));
      ul.append(li);
    }
    return [criar("h3", c), ul];
  });
  $("favoritos").replaceChildren(...(partes.length ? partes : [criar("p", "Adicione os sites que você abre todo dia.", "menor")]));

  const salvos = new Set(favs.map((f) => new URL(f.url).hostname));
  const sites = (await chrome.topSites.get()).filter((s) => ehWeb(s.url) && !salvos.has(new URL(s.url).hostname)).slice(0, 5);
  $("sec-sugestoes").hidden = sites.length === 0;
  $("sugestoes").replaceChildren(...sites.map((s) => {
    const nome = s.title || new URL(s.url).hostname;
    const li = criar("li");
    li.append(link(nome, s.url), botao("Escolher", () => {
      $("fav-url").value = s.url;
      $("fav-nome").value = nome;
      $("form-favorito").parentElement.open = true;
      $("fav-categoria").focus();
    }, "discreto", `Adicionar ${nome} aos favoritos`));
    return li;
  }));
}
async function adicionarFavorito(e) {
  e.preventDefault();
  $("fav-erro").textContent = "";
  const bruto = $("fav-url").value.trim();
  let url;
  try {
    url = new URL(ehWeb(bruto) ? bruto : `https://${bruto}`);
    if (!url.hostname.includes(".") && url.hostname !== "localhost") throw new Error();
  } catch {
    $("fav-erro").textContent = "Endereço inválido. Use algo como exemplo.com.br.";
    return;
  }
  const favs = (await ler("favoritos", [])).filter((f) => f.url !== url.href);
  favs.push({ url: url.href, nome: $("fav-nome").value.trim() || url.hostname.replace(/^www\./, ""), categoria: $("fav-categoria").value });
  await salvar("favoritos", favs);
  e.target.reset();
  await mostrarFavoritos();
}

async function iniciar() {
  $("fav-categoria").append(...CATEGORIAS.map((c) => criar("option", c)));
  $("guardar").addEventListener("click", guardarAbas);
  $("form-cidade").addEventListener("submit", buscarCidade);
  $("form-favorito").addEventListener("submit", adicionarFavorito);
  for (const evento of [chrome.tabs.onCreated, chrome.tabs.onRemoved, chrome.tabs.onUpdated]) evento.addListener(contarAbas);
  const tema = await ler("tema", "Principais");
  await Promise.allSettled([
    iniciarCabecalho(), contarAbas(), mostrarGuardadas(), mostrarClima(), mostrarFavoritos(),
    mostrarNoticias(TEMAS[tema] ? tema : "Principais")
  ]);
}
iniciar();
