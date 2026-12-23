const PAINEL = chrome.runtime.getURL("painel.html");

// Reaproveita o painel se ele já estiver aberto, em vez de criar outro.
async function abrirPainel() {
  const abertos = (await chrome.tabs.query({})).filter((t) => (t.url || t.pendingUrl) === PAINEL);
  if (abertos.length > 0) {
    await chrome.tabs.update(abertos[0].id, { active: true });
    await chrome.windows.update(abertos[0].windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: PAINEL });
  }
}

// Espera um pouco para o navegador terminar de restaurar as abas de ontem.
chrome.runtime.onStartup.addListener(() => setTimeout(abrirPainel, 1500));
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") abrirPainel();
});
chrome.action.onClicked.addListener(abrirPainel);
