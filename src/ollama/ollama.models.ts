export const OLLAMA_MODELS = {
  qwen: 'qwen2.5:1.5b',
  lfm3_audio: 'lfm3-audio:2b',
} as const;

export type OllamaModelKey = keyof typeof OLLAMA_MODELS;

export const OLLAMA_TEXT_MODELS = ['qwen'] as const;
export type OllamaTextModelKey = (typeof OLLAMA_TEXT_MODELS)[number];
