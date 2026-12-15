# Token Organizer POC — MapTool 1.18.9

Protótipo mínimo de uma Add-on Library para MapTool.

## O que está implementado

- Consulta os tokens do mapa atual.
- Exibe **TOKENS** e os grupos em uma lista vertical; cada cabeçalho expande ou recolhe os tokens abaixo dele.
- Mantém seleção interna: clique seleciona, Ctrl adiciona e Shift seleciona um intervalo.
- Um clique em um token também chama a macro `SelectToken` para selecioná-lo no editor.
- Cria e exclui grupos nomeados; agrupar com um nome existente mescla os tokens nesse grupo sem duplicatas.
- Ao excluir um grupo, seus tokens voltam para **TOKENS**.
- Permite ocultar ou exibir os tokens de cada grupo.
- Apaga os tokens selecionados e renomeia os selecionados com o mesmo nome informado.
- Guarda os grupos como propriedade da Add-on Library na campanha e recupera os dados em cada atualização.
- Remove dos grupos, ao atualizar, IDs de tokens que não existem mais e salva a lista sincronizada na campanha.
- Atualiza a lista manualmente pelo botão **Atualizar**.

## O que NÃO está implementado

- Drag and Drop.
- Sincronização quando a seleção é alterada diretamente no mapa.
- Mudança automática da layer ativa antes da seleção.
- Atualização automática quando tokens são criados, removidos ou movidos.

## Instalação

1. Abra uma campanha no MapTool **1.18.9**.
2. Selecione **File → Add On Libraries...** (ou **File → Import Add-On Library**, conforme a opção exibida na sua instalação).
3. Importe `TokenOrganizer.mtlib` que acompanha este projeto.
4. Ao carregar a campanha, o evento `onInit` abrirá automaticamente a janela Token Organizer. Para abrir a janela manualmente novamente, execute:

```mt
[macro("OpenOrganizer@lib:com.lozango.tokenorganizer"): ""]
```

Se a macro não for encontrada, confirme que a biblioteca foi adicionada à campanha e que o namespace no arquivo `library.json` é `com.lozango.tokenorganizer`.

## Teste recomendado

1. Coloque pelo menos um token em cada layer.
2. Execute **Atualizar**.
3. Selecione alguns tokens e crie um grupo com nome.
4. Confira se os tokens agrupados aparecem abaixo do botão do grupo e não abaixo de **TOKENS**.
5. Selecione outros tokens e crie um grupo com o mesmo nome; confira que foram mesclados sem duplicatas.
6. Clique no botão do grupo para recolher e expandir seus tokens; exclua o grupo e confira se voltaram para **TOKENS**.
7. Selecione tokens, renomeie-os para o mesmo nome e depois apague-os usando os botões da interface.
8. Remova um token no mapa, atualize a interface e confirme que seu ID foi removido do grupo.

## Limitação importante da seleção

A macro `SelectToken` solicita a seleção do token clicado no editor. A seleção múltipla com Ctrl/Shift é mantida na interface e não é enviada como seleção múltipla ao editor.

A listagem usa `getTokens("json", conditions)` para consultar os tokens do mapa atual. As macros `SaveTokenGroups` e `LoadTokenGroups` persistem a lista de grupos na campanha usando `setLibProperty()` e `getLibProperty()` da Add-on Library. A lista de tokens e os grupos são atualizados pelo botão **Atualizar**.

## Estrutura do projeto

```text
src/
  library.json
  library/
    mtscript/public/
      OpenOrganizer.mts
      ListTokens.mts
      SaveTokenGroups.mts
      LoadTokenGroups.mts
      SelectToken.mts
    public/
      index.html
      style.css
      app.js
```

## Observações

- IDs são usados como referência; nomes não são identificadores únicos.
- A lista é uma fotografia do mapa no momento da atualização.
- A ferramenta não altera propriedades, posição ou layer dos tokens.
