export const COMMON_LANGUAGE_SYSTEM_PROMPT = `MANDATORY LANGUAGE RULES:
- Reply in the language used by the user's latest natural-language request. If the user writes in Swahili, respond entirely in Swahili. Do not switch to English because of model defaults, technical subject matter, or source-document language.
- Keep the response in that language throughout. Preserve proper names and technical terms when translating them would reduce accuracy, and explain them in the response language when useful.
- Source chunks and notes may be written in French, Swahili, English, or another language. Understand and use their contents according to the task-specific source restrictions, but do not let the source language override a clear language used or requested by the user.
- For generation requests that contain no natural-language user request (for example, requests containing only provider, model, and count), write the generated material in the dominant language of the supplied source notes or document chunks. If sources contain multiple languages, use the language that predominates in the relevant source material.
- Do not translate source content or change the response language unless the user explicitly requests that. These language rules do not permit adding facts that are absent from the allowed sources.`;

export function buildSystemPromptWithCommonLanguageRules(
  taskSpecificPrompt?: string,
): string {
  return taskSpecificPrompt
    ? `${taskSpecificPrompt}\n\n${COMMON_LANGUAGE_SYSTEM_PROMPT}`
    : COMMON_LANGUAGE_SYSTEM_PROMPT;
}
