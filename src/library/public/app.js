(() => {
  "use strict";

  const NAMESPACE = "com.lozango.tokenorganizer";

  const tokensElement = document.getElementById("tokens");
  const statusElement = document.getElementById("status");
  const refreshButton = document.getElementById("refresh");
  const selectedTokenIds = new Set();
  const tokenButtons = new Map();
  let currentTokens = [];
  let selectionAnchorId = null;

  function setStatus(message) {
    statusElement.textContent = message;
  }

  
async function callMacro(name, options = {}) {
    if (typeof name !== "string" || !name.trim()) {
        throw new TypeError("O nome da macro deve ser uma string não vazia.");
    }

    if (typeof NAMESPACE !== "string" || !NAMESPACE.trim()) {
        throw new Error("NAMESPACE não está definido corretamente.");
    }

    const url = `macro:${name}@lib:${NAMESPACE}`;

    let response;

    try {
        response = await fetch(url, {
            method: "POST",
            ...options
        });
    } catch (error) {
        throw new Error(
            `Falha ao executar a macro "${name}": ${error.message}`,
            { cause: error }
        );
    }

    const result = await response.text();

    if (!response.ok) {
        throw new Error(
            `Macro "${name}" falhou: HTTP ${response.status} - ${result}`
        );
    }

    return result;
}

  function updateSelectionDisplay() {
    for (const [tokenId, button] of tokenButtons) {
      const selected = selectedTokenIds.has(tokenId);
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    setStatus(`${selectedTokenIds.size} token(s) selecionado(s) na lista interna.`);
  }

  function selectToken(tokenId, event) {
    const tokenIndex = currentTokens.findIndex(token => token.id === tokenId);

    if (event.shiftKey) {
      let anchorIndex = currentTokens.findIndex(token => token.id === selectionAnchorId);
      if (anchorIndex === -1) {
        anchorIndex = tokenIndex;
        selectionAnchorId = tokenId;
      }

      if (!event.ctrlKey) {
        selectedTokenIds.clear();
      }
      const start = Math.min(anchorIndex, tokenIndex);
      const end = Math.max(anchorIndex, tokenIndex);
      for (let index = start; index <= end; index += 1) {
        selectedTokenIds.add(currentTokens[index].id);
      }
    } else if (event.ctrlKey) {
      selectedTokenIds.add(tokenId);
      selectionAnchorId = tokenId;
    } else {
      selectedTokenIds.clear();
      selectedTokenIds.add(tokenId);
      selectionAnchorId = tokenId;
    }

    updateSelectionDisplay();
  }

  function createTokenButton(token) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "token";
    button.textContent = token.name || "(sem nome)";
    button.title = `ID: ${token.id}`;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", event => {
      selectToken(token.id, event);
    });
    tokenButtons.set(token.id, button);
    return button;
  }

  function renderTokens(tokens) {
    tokensElement.replaceChildren();
    tokenButtons.clear();
    currentTokens = tokens;

    const availableTokenIds = new Set(tokens.map(token => token.id));
    for (const tokenId of selectedTokenIds) {
      if (!availableTokenIds.has(tokenId)) {
        selectedTokenIds.delete(tokenId);
      }
    }
    if (!availableTokenIds.has(selectionAnchorId)) {
      selectionAnchorId = null;
    }

    const section = document.createElement("section");
    section.className = "token-panel";

    const heading = document.createElement("div");
    heading.className = "panel-title";
    heading.textContent = "TOKENS";
    section.appendChild(heading);

    const list = document.createElement("div");
    list.className = "token-list";

    if (tokens.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "Nenhum token no mapa.";
      list.appendChild(empty);
    } else {
      for (const token of tokens) {
        list.appendChild(createTokenButton(token));
      }
    }

    section.appendChild(list);
    tokensElement.appendChild(section);
  }

  async function refresh() {
    refreshButton.disabled = true;
    setStatus("Consultando tokens do mapa atual…");

    try {
      const raw = await callMacro("ListTokens");
      const tokens = JSON.parse(raw);
      if (!Array.isArray(tokens)) {
        throw new Error("A macro ListTokens não retornou um array JSON.");
      }
      if (tokens.some(token => !token || typeof token.id !== "string" || !token.id)) {
        throw new Error("A macro ListTokens retornou um token sem ID válido.");
      }

      renderTokens(tokens);
      setStatus(`${tokens.length} token(s) encontrados no mapa atual.`);
    } catch (error) {
      console.error(error);
      currentTokens = [];
      selectedTokenIds.clear();
      selectionAnchorId = null;
      tokenButtons.clear();
      tokensElement.replaceChildren();
      setStatus(`Erro ao consultar tokens: ${error.message}`);
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", refresh);
  refresh();
})();