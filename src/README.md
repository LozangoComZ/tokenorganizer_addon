# Token Organizer POC — MapTool 1.18.9

Protótipo mínimo de uma Add-on Library para MapTool.

## O que está implementado

- Consulta os tokens do mapa atual.
- Lista os tokens separados pelas quatro layers: Token, Hidden, Object e Background.
- Atualiza a lista manualmente pelo botão **Atualizar**.
- Ao clicar em um botão de token, chama uma macro MTscript que executa `selectTokens(tokenId)`.

## O que NÃO está implementado

- Grupos.
- Drag and Drop.
- Seleção múltipla ou Shift-range.
- Sincronização quando a seleção é alterada diretamente no mapa.
- Mudança automática da layer ativa antes da seleção.
- Atualização automática quando tokens são criados, removidos ou movidos.

## Instalação

1. Abra uma campanha no MapTool **1.18.9**.
2. Selecione **File → Add On Libraries...** (ou **File → Import Add-On Library**, conforme a opção exibida na sua instalação).
3. Importe `TokenOrganizer.mtlib` que acompanha este projeto.
4. Abra o painel de chat e execute a macro abaixo:

```mt
[macro("OpenOrganizer@lib:com.lozango.tokenorganizer"): ""]
```

5. A janela Token Organizer será aberta.

Se a macro não for encontrada, confirme que a biblioteca foi adicionada à campanha e que o namespace no arquivo `library.json` é `com.lozango.tokenorganizer`.

## Teste recomendado

1. Coloque pelo menos um token em cada layer.
2. Execute **Atualizar**.
3. Confira se cada token aparece na seção correspondente.
4. Clique em um token da layer Token e confirme se ele fica selecionado no editor.
5. Repita o teste nas layers Hidden, Object e Background.

## Limitação importante da seleção

O protótipo usa a função MTscript `selectTokens(tokenId)`. Ela solicita a seleção do token pelo ID, mas esta versão não altera explicitamente a layer ativa do editor antes da chamada. Portanto, o comportamento nas layers Hidden, Object e Background precisa ser validado no seu MapTool 1.18.9 e com as permissões do usuário atual.

A listagem usa `getTokens("json", conditions)` com as quatro layers e `getName(id)` / `getLayer(id)` para montar os dados. A comunicação entre a página HTML5 e as macros usa `fetch()` com a URI da Add-on Library, funcionalidade disponível na linha MapTool 1.18.

## Estrutura do projeto

```text
src/
  library.json
  library/
    mtscript/public/
      OpenOrganizer.mts
      ListTokens.mts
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
