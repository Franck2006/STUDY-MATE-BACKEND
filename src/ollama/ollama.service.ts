import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OLLAMA_MODELS, OllamaModelKey } from './ollama.models';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

@Injectable()
export class OllamaService {
  constructor(private readonly configService: ConfigService) {}

  async generateText(
    prompt: string,
    model: OllamaModelKey = 'qwen',
    systemPrompt?: string,
    format?: 'json',
  ): Promise<string> {
    let response: Response;
    try {
      response = await fetch(`${this.getBaseUrl()}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: OLLAMA_MODELS[model],
          prompt,
          ...(systemPrompt ? { system: systemPrompt } : {}),
          ...(format ? { format } : {}),
          stream: false,
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      throw new ServiceUnavailableException('Could not connect to Ollama', {
        cause: error,
      });
    }

    console.log('Ollama response status:', response);

    if (!response.ok) {
      throw new BadGatewayException(`Ollama returned HTTP ${response.status}`);
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch (error) {
      throw new BadGatewayException('Ollama returned invalid JSON', {
        cause: error,
      });
    }

    if (
      !isRecord(result) ||
      typeof result.response !== 'string' ||
      !result.response
    ) {
      throw new BadGatewayException('Ollama returned no generated text');
    }

    return result.response;
  }

  async transcribeAudio(
    audio: Buffer,
    mimeType: string,
    fileExtension: string,
    prompt?: string,
  ): Promise<string> {
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([Uint8Array.from(audio)], { type: mimeType }),
      `recording.${fileExtension}`,
    );
    formData.append('model', OLLAMA_MODELS.lfm3_audio);
    formData.append(
      'prompt',
      prompt?.trim() ||
        'Transcribe the speech in this audio. Return only the transcript.',
    );

    let response: Response;
    try {
      response = await fetch(`${this.getBaseUrl()}/v1/audio/transcriptions`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      throw new ServiceUnavailableException('Could not connect to Ollama', {
        cause: error,
      });
    }

    if (!response.ok) {
      throw new BadGatewayException(`Ollama returned HTTP ${response.status}`);
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch (error) {
      throw new BadGatewayException('Ollama returned invalid JSON', {
        cause: error,
      });
    }

    if (!isRecord(result) || typeof result.text !== 'string' || !result.text) {
      throw new BadGatewayException('Ollama returned no audio transcription');
    }

    return result.text;
  }

  private getBaseUrl(): string {
    const host =
      this.configService.get<string>('OLLAMA_HOST')?.trim() ||
      'http://127.0.0.1:11434';
    return `${/^https?:\/\//i.test(host) ? '' : 'http://'}${host}`.replace(
      /\/+$/,
      '',
    );
  }
}
