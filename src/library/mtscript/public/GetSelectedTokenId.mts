[h: selectedTokens = getSelected()]
[h: tokenId = if(listCount(selectedTokens) > 0, listGet(selectedTokens, 0), "")]
[r: tokenId]