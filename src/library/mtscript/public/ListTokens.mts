[h: layerNames = json.append("[]", "TOKEN", "HIDDEN", "OBJECT", "BACKGROUND")]
[h: conditions = json.set("{}", "layer", layerNames)]
[h: tokenIds = getTokens("json", conditions)]
[h: result = "[]"]

[h, foreach(tokenId, tokenIds), code: {
    [h: tokenData = json.set(
        "{}",
        "id", tokenId,
        "name", getName(tokenId),
        "layer", getLayer(tokenId)
    )]
    [h: result = json.append(result, tokenData)]
}]

[r: result]
