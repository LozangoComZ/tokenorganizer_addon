[h: tokenId = json.get(macro.args, "id")]
[h: tokenName = json.get(macro.args, "name")]
[h: setName(tokenName, tokenId)]
[r: "OK"]
