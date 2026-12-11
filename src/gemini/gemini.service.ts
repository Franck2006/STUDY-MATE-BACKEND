import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const GEMINI_MODEL = 'gemini-2.5-flash';

type GeminiPart =
  { text: string } | { inlineData: { mimeType: string; data: string } };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

@Injectable()
export class GeminiService {
  constructor(private readonly configService: ConfigService) {}

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    return this.generateContent([{ text: prompt }], systemPrompt);
  }

  async transcribeAudio(
    audio: Buffer,
    mimeType: string,
    prompt?: string,
  ): Promise<string> {
    return this.generateContent([
      {
        text:
          prompt?.trim() ||
          'Transcribe the speech in this audio. Return only the transcript.',
      },
      {
        inlineData: {
          mimeType,
          data: audio.toString('base64'),
        },
      },
    ]);
  }

  private async generateContent(
    parts: GeminiPart[],
    systemPrompt?: string,
  ): Promise<string> {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts }],
            ...(systemPrompt
              ? { systemInstruction: { parts: [{ text: systemPrompt }] } }
              : {}),
          }),
          signal: AbortSignal.timeout(60_000),
        },
      );
    } catch (error) {
      throw new ServiceUnavailableException('Could not connect to Gemini', {
        cause: error,
      });
    }

    if (!response.ok) {
      throw new BadGatewayException(`Gemini returned HTTP ${response.status}`);
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch (error) {
      throw new BadGatewayException('Gemini returned invalid JSON', {
        cause: error,
      });
    }

    const candidates =
      isRecord(result) && Array.isArray(result.candidates)
        ? result.candidates
        : [];
    const text = candidates
      .flatMap((candidate) => {
        if (
          !isRecord(candidate) ||
          !isRecord(candidate.content) ||
          !Array.isArray(candidate.content.parts)
        ) {
          return [];
        }

        return candidate.content.parts
          .filter(isRecord)
          .map((part) => part.text)
          .filter((part): part is string => typeof part === 'string');
      })
      .join('');

    if (!text) {
      throw new BadGatewayException('Gemini returned no generated text');
    }

    return text;
  }
}
