export const COMMON_LANGUAGE_SYSTEM_PROMPT = `MANDATORY LANGUAGE SELECTION — apply these rules in order:
1. If the user explicitly requests an output language (for example, asks for a translation), use that requested language.
2. Otherwise, answer in the language of the user's latest natural-language message. Detect the language from the actual message and match it; this applies equally to Swahili, French, English, and every other language.
3. Swahili is NOT the default, preferred, or fallback language. Use Swahili only when the user writes in Swahili, explicitly asks for Swahili, or the source-language fallback below selects it.
4. If there is no natural-language user message or language request (for example, a generation request containing only provider, model, and count), generate content in the dominant language of the supplied source notes or document chunks.
5. Source language determines the factual material, not the response language, whenever the user's message or explicit language request establishes a language. For multilingual input, use the language of the user's main request; for multilingual source material with no user-language signal, use the dominant source language.

Keep the entire answer in the selected language. Do not drift into Swahili or English because of model habits, technical terms, or the source language. Preserve names and technical terms when translating them would reduce accuracy, but explain them in the selected language where useful. These rules do not permit adding facts absent from the allowed sources.`;

export function buildSystemPromptWithCommonLanguageRules(
  taskSpecificPrompt?: string,
): string {
  return taskSpecificPrompt
    ? `${taskSpecificPrompt}\n\n${COMMON_LANGUAGE_SYSTEM_PROMPT}`
    : COMMON_LANGUAGE_SYSTEM_PROMPT;
}
