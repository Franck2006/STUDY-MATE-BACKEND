export function parseModelJsonResponse(text: string): unknown {
  const trimmedText = text.trim();
  const fencedJson = trimmedText.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return JSON.parse(fencedJson?.[1] ?? trimmedText);
}
