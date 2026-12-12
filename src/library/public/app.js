(() => {
  "use strict";

  const NAMESPACE = "com.lozango.tokenorganizer";
  const LAYERS = [
    ["TOKEN", "Token"],
    ["HIDDEN", "Hidden (GM)"],
    ["OBJECT", "Object"],
    ["BACKGROUND", "Background"]
  ];

  const layersElement = document.getElementById("layers");
  const statusElement = document.getElementById("status");
  const refreshButton = document.getElementById("refresh");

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


  function createTokenButton(token) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "token";
    button.textContent = token.name || "(sem nome)";
    button.title = `ID: ${token.id}\nLayer: ${token.layer}`;

    button.addEventListener("click", async () => {
      button.disabled = true;
      setStatus(`Solicitando seleção: ${token.name || token.id}`);
      try {
        await callMacro("SelectToken", {
          method: "POST",
          body: token.id
        });
        setStatus(`Seleção solicitada: ${token.name || token.id}`);
      } catch (error) {
        console.error(error);
        setStatus(`Falha ao selecionar: ${error.message}`);
      } finally {
        button.disabled = false;
      }
    });

    return button;
  }

  function renderTokens(tokens) {
    layersElement.replaceChildren();

    for (const [layerId, layerLabel] of LAYERS) {
      const section = document.createElement("section");
      section.className = "layer";

      const heading = document.createElement("div");
      heading.className = "layer-title";
      const layerTokens = tokens.filter(token => token.layer === layerId);
      heading.textContent = `${layerLabel.toUpperCase()} · ${layerTokens.length}`;
      section.appendChild(heading);

      const list = document.createElement("div");
      list.className = "token-list";

      if (layerTokens.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = "Nenhum token nesta layer.";
        list.appendChild(empty);
      } else {
        for (const token of layerTokens) {
          list.appendChild(createTokenButton(token));
        }
      }

      section.appendChild(list);
      layersElement.appendChild(section);
    }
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
      renderTokens(tokens);
      setStatus(`${tokens.length} token(s) encontrados no mapa atual.`);
    } catch (error) {
      console.error(error);
      layersElement.replaceChildren();
      setStatus(`Erro ao consultar tokens: ${error.message}`);
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", refresh);
  refresh();
})();