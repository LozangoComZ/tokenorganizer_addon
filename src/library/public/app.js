(() => {
  "use strict";

  const NAMESPACE = "com.lozango.tokenorganizer";

  const groupsListElement = document.getElementById("groups-list");
  const statusElement = document.getElementById("status");
  const refreshButton = document.getElementById("refresh");
  const groupSelectedButton = document.getElementById("group-selected");
  const deleteSelectedButton = document.getElementById("delete-selected");
  const renameSelectedButton = document.getElementById("rename-selected");
  const groupForm = document.getElementById("group-form");
  const groupNameInput = document.getElementById("group-name");
  const cancelGroupButton = document.getElementById("cancel-group");
  const renameForm = document.getElementById("rename-form");
  const renameNameInput = document.getElementById("rename-name");
  const cancelRenameButton = document.getElementById("cancel-rename");
  const selectedTokenIds = new Set();
  const tokenButtons = new Map();
  let groups = [];
  let currentTokens = [];
  let displayedTokens = [];
  let tokensExpanded = true;
  let selectionAnchorId = null;
  let groupSaveError = null;
  let tokenActionInProgress = false;

  function setStatus(message) {
    statusElement.textContent = groupSaveError
      ? `${message} Erro ao salvar os grupos na campanha: ${groupSaveError.message}`
      : message;
  }

  function updateSelectionActions() {
    const disabled = selectedTokenIds.size === 0 || tokenActionInProgress;
    groupSelectedButton.disabled = disabled;
    deleteSelectedButton.disabled = disabled;
    renameSelectedButton.disabled = disabled;
  }

  async function callMacro(name, options = {}) {
    if (typeof name !== "string" || !name.trim()) {
      throw new TypeError("O nome da macro deve ser uma string não vazia.");
    }

    const url = `macro:${name}@lib:${NAMESPACE}`;
    let response;

    try {
      response = await fetch(url, {
        method: "POST",
        ...options
      });
    } catch (error) {
      throw new Error(`Falha ao executar a macro "${name}": ${error.message}`, { cause: error });
    }

    const result = await response.text();
    if (!response.ok) {
      throw new Error(`Macro "${name}" falhou: HTTP ${response.status} - ${result}`);
    }
    return result;
  }

  function parseGroups(rawGroups) {
    const parsedGroups = JSON.parse(rawGroups);
    if (!Array.isArray(parsedGroups)) {
      throw new Error("A macro LoadTokenGroups não retornou um array JSON.");
    }

    const groupIds = new Set();
    for (const group of parsedGroups) {
      if (
        !group ||
        typeof group.id !== "string" ||
        !group.id ||
        typeof group.name !== "string" ||
        !group.name.trim() ||
        !Array.isArray(group.tokenIds) ||
        group.tokenIds.some(tokenId => typeof tokenId !== "string" || !tokenId) ||
        typeof group.hidden !== "boolean" ||
        groupIds.has(group.id)
      ) {
        throw new Error("A macro LoadTokenGroups retornou grupos inválidos.");
      }
      groupIds.add(group.id);
    }

    return parsedGroups;
  }

  async function saveGroups(nextGroups) {
    await callMacro("SaveTokenGroups", {
      method: "POST",
      body: JSON.stringify(nextGroups)
    });
    groups = nextGroups;
    groupSaveError = null;
  }

  function reportGroupSaveError(error) {
    groupSaveError = error;
    console.error(error);
    setStatus(`Falha ao salvar grupos na campanha: ${error.message}`);
  }

  function getGroupedTokenIds() {
    return new Set(groups.flatMap(group => group.tokenIds));
  }

  function updateSelectionDisplay() {
    for (const [tokenId, button] of tokenButtons) {
      const selected = selectedTokenIds.has(tokenId);
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    updateSelectionActions();
    setStatus(`${selectedTokenIds.size} token(s) selecionado(s) na lista interna.`);
  }

  function selectToken(tokenId, event) {
    const tokenIndex = displayedTokens.findIndex(token => token.id === tokenId);

    if (event.shiftKey) {
      let anchorIndex = displayedTokens.findIndex(token => token.id === selectionAnchorId);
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
        selectedTokenIds.add(displayedTokens[index].id);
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
    button.setAttribute("aria-pressed", String(selectedTokenIds.has(token.id)));
    if (selectedTokenIds.has(token.id)) {
      button.classList.add("selected");
    }
    button.addEventListener("click", async event => {
      selectToken(token.id, event);
      try {
        await callMacro("SelectToken", {
          method: "POST",
          body: token.id
        });
        await callMacro("GoToToken", {
          method: "POST",
          body: token.id
        });
        setStatus(`Token "${token.name || token.id}" selecionado no editor.`);
      } catch (error) {
        console.error(error);
        setStatus(`Falha ao selecionar "${token.name || token.id}": ${error.message}`);
      }
    });
    tokenButtons.set(token.id, button);
    return button;
  }

  function renderTokenList(tokens, emptyMessage) {
    const list = document.createElement("div");
    list.className = "token-list";
    displayedTokens.push(...tokens);

    if (tokens.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = emptyMessage;
      list.appendChild(empty);
    } else {
      for (const token of tokens) {
        list.appendChild(createTokenButton(token));
      }
    }
    return list;
  }

  function createGroupSection(name, tokens, expanded, onToggle, emptyMessage, onDelete) {
    const section = document.createElement("section");
    section.className = "token-group";

    const header = document.createElement("div");
    header.className = expanded ? "group-header expanded" : "group-header";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "group-button";
    button.setAttribute("aria-expanded", String(expanded));

    const label = document.createElement("span");
    label.className = "group-name";
    label.textContent = name;
    button.appendChild(label);

    const count = document.createElement("span");
    count.className = "group-count";
    count.textContent = String(tokens.length);
    button.appendChild(count);

    button.addEventListener("click", onToggle);
    header.appendChild(button);

    if (onDelete) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete-group";
      deleteButton.textContent = "Excluir";
      deleteButton.title = `Excluir grupo ${name}`;
      deleteButton.setAttribute("aria-label", `Excluir grupo ${name}`);
      deleteButton.addEventListener("click", onDelete);
      header.appendChild(deleteButton);
    }

    section.appendChild(header);
    if (expanded) {
      section.appendChild(renderTokenList(tokens, emptyMessage));
    }
    return section;
  }

  function renderGroupsList() {
    groupsListElement.replaceChildren();
    tokenButtons.clear();
    displayedTokens = [];

    const groupedTokenIds = getGroupedTokenIds();
    const ungroupedTokens = currentTokens.filter(token => !groupedTokenIds.has(token.id));
    groupsListElement.appendChild(
      createGroupSection(
        "TOKENS",
        ungroupedTokens,
        tokensExpanded,
        () => {
          tokensExpanded = !tokensExpanded;
          renderGroupsList();
        },
        "Nenhum token sem grupo.",
        null
      )
    );

    for (const group of groups) {
      const groupTokens = group.tokenIds
        .map(tokenId => currentTokens.find(token => token.id === tokenId))
        .filter(Boolean);

      groupsListElement.appendChild(
        createGroupSection(
          group.name,
          groupTokens,
          !group.hidden,
          async () => {
            const nextGroups = groups.map(item => item.id === group.id
              ? { ...item, hidden: !item.hidden }
              : item);
            try {
              await saveGroups(nextGroups);
              renderGroupsList();
              setStatus(group.hidden ? `Grupo "${group.name}" expandido.` : `Grupo "${group.name}" recolhido.`);
            } catch (error) {
              reportGroupSaveError(error);
            }
          },
          "Este grupo não contém tokens.",
          () => deleteGroup(group.id)
        )
      );
    }

    updateSelectionActions();
  }

  async function deleteGroup(groupId) {
    const group = groups.find(item => item.id === groupId);
    if (!group) {
      return;
    }

    try {
      await saveGroups(groups.filter(item => item.id !== groupId));
      tokensExpanded = true;
      renderGroupsList();
      setStatus(`Grupo "${group.name}" excluído; seus tokens voltaram para TOKENS.`);
    } catch (error) {
      reportGroupSaveError(error);
    }
  }

  async function syncGroupsWithTokens(tokens) {
    const existingIds = new Set(tokens.map(token => token.id));
    const nextGroups = groups.map(group => ({
      ...group,
      tokenIds: group.tokenIds.filter(tokenId => existingIds.has(tokenId))
    }));
    const changed = nextGroups.some((group, index) =>
      group.tokenIds.length !== groups[index].tokenIds.length
    );

    if (changed || groupSaveError) {
      await saveGroups(nextGroups);
    }
  }

  async function createGroup() {
    const name = groupNameInput.value.trim();
    if (!name) {
      setStatus("Informe um nome para o grupo.");
      groupNameInput.focus();
      return;
    }

    const tokenIds = currentTokens
      .filter(token => selectedTokenIds.has(token.id))
      .map(token => token.id);
    if (tokenIds.length === 0) {
      setStatus("Selecione ao menos um token antes de criar um grupo.");
      return;
    }

    const groupId = `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const nextGroups = groups
      .map(group => ({
        ...group,
        tokenIds: group.tokenIds.filter(tokenId => !selectedTokenIds.has(tokenId))
      }))
      .concat({ id: groupId, name, tokenIds, hidden: false });

    try {
      await saveGroups(nextGroups);
    } catch (error) {
      reportGroupSaveError(error);
      return;
    }
    selectedTokenIds.clear();
    selectionAnchorId = null;
    groupNameInput.value = "";
    groupForm.hidden = true;
    render();
    setStatus(`Grupo "${name}" criado com ${tokenIds.length} token(s).`);
  }

  function getOperationStatus(action, successes, failures) {
    let message = `${successes} token(s) ${action}.`;
    if (failures.length > 0) {
      const details = failures
        .map(({ token, error }) => `${token.name || token.id}: ${error.message}`)
        .join("; ");
      message += ` Falha em ${failures.length}: ${details}`;
    }
    return message;
  }

  async function deleteSelectedTokens() {
    if (tokenActionInProgress) {
      return;
    }

    const tokens = currentTokens.filter(token => selectedTokenIds.has(token.id));
    if (tokens.length === 0) {
      return;
    }

    tokenActionInProgress = true;
    updateSelectionActions();
    setStatus(`Apagando ${tokens.length} token(s)...`);

    const deletedIds = new Set();
    const failures = [];
    for (const token of tokens) {
      try {
        await callMacro("RemoveToken", {
          method: "POST",
          body: token.id
        });
        deletedIds.add(token.id);
      } catch (error) {
        console.error(error);
        failures.push({ token, error });
      }
    }

    if (deletedIds.size > 0) {
      currentTokens = currentTokens.filter(token => !deletedIds.has(token.id));
      for (const tokenId of deletedIds) {
        selectedTokenIds.delete(tokenId);
      }
      if (deletedIds.has(selectionAnchorId)) {
        selectionAnchorId = null;
      }

      const nextGroups = groups.map(group => ({
        ...group,
        tokenIds: group.tokenIds.filter(tokenId => !deletedIds.has(tokenId))
      }));
      if (nextGroups.some((group, index) =>
        group.tokenIds.length !== groups[index].tokenIds.length
      )) {
        try {
          await saveGroups(nextGroups);
        } catch (error) {
          reportGroupSaveError(error);
        }
      }
      renderGroupsList();
    }

    tokenActionInProgress = false;
    updateSelectionActions();
    setStatus(getOperationStatus("apagado(s)", deletedIds.size, failures));
  }

  async function renameSelectedTokens() {
    if (tokenActionInProgress) {
      return;
    }

    const name = renameNameInput.value.trim();
    if (!name) {
      setStatus("Informe o novo nome dos tokens selecionados.");
      renameNameInput.focus();
      return;
    }

    const tokens = currentTokens.filter(token => selectedTokenIds.has(token.id));
    if (tokens.length === 0) {
      return;
    }

    tokenActionInProgress = true;
    updateSelectionActions();
    setStatus(`Renomeando ${tokens.length} token(s)...`);

    const renamedIds = new Set();
    const failures = [];
    for (const token of tokens) {
      try {
        await callMacro("RenameToken", {
          method: "POST",
          body: JSON.stringify({ id: token.id, name })
        });
        renamedIds.add(token.id);
      } catch (error) {
        console.error(error);
        failures.push({ token, error });
      }
    }

    if (renamedIds.size > 0) {
      currentTokens = currentTokens.map(token =>
        renamedIds.has(token.id) ? { ...token, name } : token
      );
      renderGroupsList();
    }

    renameForm.hidden = true;
    renameNameInput.value = "";
    tokenActionInProgress = false;
    updateSelectionActions();
    const message = getOperationStatus(`renomeado(s) para "${name}"`, renamedIds.size, failures);
    setStatus(message);
  }

  function render(tokens) {
    if (tokens) {
      currentTokens = tokens;
      const availableIds = new Set(tokens.map(token => token.id));
      for (const tokenId of selectedTokenIds) {
        if (!availableIds.has(tokenId)) {
          selectedTokenIds.delete(tokenId);
        }
      }
      if (!availableIds.has(selectionAnchorId)) {
        selectionAnchorId = null;
      }
    }
    renderGroupsList();
  }

  async function refresh() {
    refreshButton.disabled = true;
    setStatus("Consultando tokens do mapa atual…");

    try {
      const [rawTokens, rawGroups] = await Promise.all([
        callMacro("ListTokens"),
        callMacro("LoadTokenGroups")
      ]);
      const tokens = JSON.parse(rawTokens);
      if (!Array.isArray(tokens)) {
        throw new Error("A macro ListTokens não retornou um array JSON.");
      }
      if (tokens.some(token => !token || typeof token.id !== "string" || !token.id)) {
        throw new Error("A macro ListTokens retornou um token sem ID válido.");
      }

      groups = parseGroups(rawGroups);
      groupSaveError = null;
      await syncGroupsWithTokens(tokens);
      render(tokens);
      setStatus(`${tokens.length} token(s) encontrados no mapa atual.`);
    } catch (error) {
      console.error(error);
      currentTokens = [];
      displayedTokens = [];
      selectedTokenIds.clear();
      selectionAnchorId = null;
      tokenButtons.clear();
      groupsListElement.replaceChildren();
      setStatus(`Erro ao consultar tokens: ${error.message}`);
    } finally {
      refreshButton.disabled = false;
    }
  }

  groupSelectedButton.addEventListener("click", () => {
    if (selectedTokenIds.size === 0) {
      return;
    }
    groupNameInput.value = "";
    groupForm.hidden = false;
    groupNameInput.focus();
  });
  groupForm.addEventListener("submit", event => {
    event.preventDefault();
    createGroup();
  });
  deleteSelectedButton.addEventListener("click", deleteSelectedTokens);
  renameSelectedButton.addEventListener("click", () => {
    if (selectedTokenIds.size === 0 || tokenActionInProgress) {
      return;
    }
    renameNameInput.value = "";
    renameForm.hidden = false;
    renameNameInput.focus();
  });
  renameForm.addEventListener("submit", event => {
    event.preventDefault();
    renameSelectedTokens();
  });
  cancelGroupButton.addEventListener("click", () => {
    groupForm.hidden = true;
    groupNameInput.value = "";
  });
  cancelRenameButton.addEventListener("click", () => {
    renameForm.hidden = true;
    renameNameInput.value = "";
  });
  refreshButton.addEventListener("click", refresh);

  render();
  refresh();
})();
