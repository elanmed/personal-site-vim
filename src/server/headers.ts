export function noCacheHeaders(contentType: string): Record<string, string> {
  return { "content-type": contentType, "cache-control": "no-cache" };
}

export function negotiatedHeaders(contentType: string): Record<string, string> {
  return {
    "content-type": contentType,
    "cache-control": "no-cache",
    vary: "Accept",
  };
}
