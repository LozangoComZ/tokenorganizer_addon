(() => {
  "use strict";

  const NAMESPACE = "com.lozango.tokenorganizer";

  const groupsListElement = document.getElementById("groups-list");
  const statusElement = document.getElementById("status");
  const findButton = document.getElementById("find");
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
  const themeToggleButton = document.getElementById("theme-toggle");
  const footerToggleButton = document.getElementById("footer-toggle");
  const helpFooter = document.getElementById("help-footer");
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
      ? `${message} Failed to save groups to the campaign: ${groupSaveError.message}`
      : message;
  }

  function updateThemeControl() {
    const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
    const label = `Switch to ${nextTheme} theme`;
    themeToggleButton.textContent = nextTheme === "dark" ? "☾" : "☀";
    themeToggleButton.title = label;
    themeToggleButton.setAttribute("aria-label", label);
  }

  function toggleFooter() {
    const showFooter = helpFooter.hidden;
    helpFooter.hidden = !showFooter;
    const label = showFooter ? "Hide help" : "Show help";
    footerToggleButton.setAttribute("aria-expanded", String(showFooter));
    footerToggleButton.setAttribute("aria-label", label);
    footerToggleButton.title = label;
  }

  function updateSelectionActions() {
    const disabled = selectedTokenIds.size === 0 || tokenActionInProgress;
    groupSelectedButton.disabled = disabled;
    deleteSelectedButton.disabled = disabled;
    renameSelectedButton.disabled = disabled;
  }

  async function callMacro(name, options = {}) {
    if (typeof name !== "string" || !name.trim()) {
      throw new TypeError("Macro name must be a non-empty string.");
    }

    const url = `macro:${name}@lib:${NAMESPACE}`;
    let response;

    try {
      response = await fetch(url, {
        method: "POST",
        ...options
      });
    } catch (error) {
      throw new Error(`Failed to run macro "${name}": ${error.message}`, { cause: error });
    }

    const result = await response.text();
    if (!response.ok) {
      throw new Error(`Macro "${name}" failed: HTTP ${response.status} - ${result}`);
    }
    return result;
  }

  function parseGroups(rawGroups) {
    const parsedGroups = JSON.parse(rawGroups);
    if (!Array.isArray(parsedGroups)) {
      throw new Error("Macro LoadTokenGroups did not return a JSON array.");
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
        throw new Error("Macro LoadTokenGroups returned invalid groups.");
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
    setStatus(`Failed to save groups to the campaign: ${error.message}`);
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
    const count = selectedTokenIds.size;
    setStatus(`${count} ${count === 1 ? "token" : "tokens"} selected in the interface.`);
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
    button.textContent = token.name || "(unnamed)";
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
        setStatus(`Token "${token.name || token.id}" selected in the editor.`);
      } catch (error) {
        console.error(error);
        setStatus(`Failed to select "${token.name || token.id}": ${error.message}`);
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
      deleteButton.textContent = "Delete";
      deleteButton.title = `Delete group ${name}`;
      deleteButton.setAttribute("aria-label", `Delete group ${name}`);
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
        "No ungrouped tokens.",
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
              setStatus(group.hidden ? `Group "${group.name}" expanded.` : `Group "${group.name}" collapsed.`);
            } catch (error) {
              reportGroupSaveError(error);
            }
          },
          "This group has no tokens.",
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
      setStatus(`Group "${group.name}" deleted; its tokens were moved to TOKENS.`);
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
      setStatus("Enter a group name.");
      groupNameInput.focus();
      return;
    }

    const tokenIds = currentTokens
      .filter(token => selectedTokenIds.has(token.id))
      .map(token => token.id);
    if (tokenIds.length === 0) {
      setStatus("Select at least one token before creating a group.");
      return;
    }

    const existingGroup = groups.find(group => group.name === name);
    const selectedIds = new Set(tokenIds);
    let nextGroups = groups.map(group => {
      if (existingGroup && group.id === existingGroup.id) {
        return {
          ...group,
          tokenIds: [...new Set([...group.tokenIds, ...tokenIds])]
        };
      }

      return {
        ...group,
        tokenIds: group.tokenIds.filter(tokenId => !selectedIds.has(tokenId))
      };
    });

    if (!existingGroup) {
      const groupId = `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      nextGroups = nextGroups.concat({ id: groupId, name, tokenIds, hidden: false });
    }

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
    if (!existingGroup) {
      setStatus(`Group "${name}" created with ${tokenIds.length} ${tokenIds.length === 1 ? "token" : "tokens"}.`);
    } else {
      const addedCount = tokenIds.filter(tokenId => !existingGroup.tokenIds.includes(tokenId)).length;
      setStatus(addedCount > 0
        ? `Added ${addedCount} ${addedCount === 1 ? "token" : "tokens"} to existing group "${name}".`
        : `The selected tokens are already in group "${name}".`);
    }
  }

  function getOperationStatus(action, successes, failures) {
    const tokenLabel = successes === 1 ? "token" : "tokens";
    let message = `${successes} ${tokenLabel} ${action}.`;
    if (failures.length > 0) {
      const details = failures
        .map(({ token, error }) => `${token.name || token.id}: ${error.message}`)
        .join("; ");
      const failureLabel = failures.length === 1 ? "failure" : "failures";
      message += ` ${failures.length} ${failureLabel}: ${details}`;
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
    setStatus(`Deleting ${tokens.length} ${tokens.length === 1 ? "token" : "tokens"}...`);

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
    setStatus(getOperationStatus("deleted", deletedIds.size, failures));
  }

  async function renameSelectedTokens() {
    if (tokenActionInProgress) {
      return;
    }

    const name = renameNameInput.value.trim();
    if (!name) {
      setStatus("Enter a new name for the selected tokens.");
      renameNameInput.focus();
      return;
    }

    const tokens = currentTokens.filter(token => selectedTokenIds.has(token.id));
    if (tokens.length === 0) {
      return;
    }

    tokenActionInProgress = true;
    updateSelectionActions();
    setStatus(`Renaming ${tokens.length} ${tokens.length === 1 ? "token" : "tokens"}...`);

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
    const message = getOperationStatus(`renamed to "${name}"`, renamedIds.size, failures);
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
    findButton.disabled = true;
    setStatus("Loading tokens from the current map…");

    try {
      const [rawTokens, rawGroups] = await Promise.all([
        callMacro("ListTokens"),
        callMacro("LoadTokenGroups")
      ]);
      const tokens = JSON.parse(rawTokens);
      if (!Array.isArray(tokens)) {
        throw new Error("Macro ListTokens did not return a JSON array.");
      }
      if (tokens.some(token => !token || typeof token.id !== "string" || !token.id)) {
        throw new Error("Macro ListTokens returned a token without a valid ID.");
      }

      groups = parseGroups(rawGroups);
      groupSaveError = null;
      await syncGroupsWithTokens(tokens);
      render(tokens);
      setStatus(`${tokens.length} ${tokens.length === 1 ? "token" : "tokens"} found on the current map.`);
    } catch (error) {
      console.error(error);
      currentTokens = [];
      displayedTokens = [];
      selectedTokenIds.clear();
      selectionAnchorId = null;
      tokenButtons.clear();
      groupsListElement.replaceChildren();
      setStatus(`Failed to load tokens: ${error.message}`);
    } finally {
      refreshButton.disabled = false;
      findButton.disabled = false;
    }
  }

  async function findEditorSelectedToken() {
    findButton.disabled = true;
    setStatus("Finding the token selected in the editor…");

    try {
      const tokenId = (await callMacro("GetSelectedTokenId")).trim();
      if (!tokenId) {
        setStatus("No token is selected in the editor.");
        return;
      }

      if (!currentTokens.some(token => token.id === tokenId)) {
        await refresh();
      }

      const token = currentTokens.find(item => item.id === tokenId);
      if (!token) {
        throw new Error("The selected token was not found on the current map.");
      }

      const tokenGroup = groups.find(group => group.tokenIds.includes(tokenId));
      if (tokenGroup && tokenGroup.hidden) {
        const nextGroups = groups.map(group => group.id === tokenGroup.id
          ? { ...group, hidden: false }
          : group);
        try {
          await saveGroups(nextGroups);
        } catch (error) {
          reportGroupSaveError(error);
          groups = nextGroups;
        }
      } else if (!tokenGroup) {
        tokensExpanded = true;
      }

      selectedTokenIds.clear();
      selectedTokenIds.add(tokenId);
      selectionAnchorId = tokenId;
      renderGroupsList();

      const tokenButton = tokenButtons.get(tokenId);
      if (tokenButton && typeof tokenButton.scrollIntoView === "function") {
        tokenButton.scrollIntoView({ block: "nearest" });
      }
      setStatus(`Found "${token.name || token.id}" and selected it in the interface.`);
    } catch (error) {
      console.error(error);
      setStatus(`Failed to find the editor-selected token: ${error.message}`);
    } finally {
      findButton.disabled = false;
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
  themeToggleButton.addEventListener("click", () => {
    document.body.dataset.theme = document.body.dataset.theme === "dark" ? "light" : "dark";
    updateThemeControl();
  });
  footerToggleButton.addEventListener("click", toggleFooter);
  findButton.addEventListener("click", findEditorSelectedToken);
  refreshButton.addEventListener("click", refresh);

  updateThemeControl();
  render();
  refresh();
})();
