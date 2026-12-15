(() => {
  "use strict";

  const NAMESPACE = "com.lozango.tokenorganizer";

  const tokensElement = document.getElementById("tokens");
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
    button.title = `ID: ${token.id}`;

    button.addEventListener("click", async () => {
      button.disabled = true;
      setStatus(`Solicitando seleção: ${token.name || token.id}`);
      try {
        await callMacro("SelectToken", {
          method: "POST",
          body: token.id
        });
        await callMacro("GoToToken", {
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
    tokensElement.replaceChildren();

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

      renderTokens(tokens);
      setStatus(`${tokens.length} token(s) encontrados no mapa atual.`);
    } catch (error) {
      console.error(error);
      tokensElement.replaceChildren();
      setStatus(`Erro ao consultar tokens: ${error.message}`);
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", refresh);
  refresh();
})();