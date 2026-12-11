import {
  BadRequestException,
  Injectable,
  OnModuleDestroy,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import Tesseract from 'tesseract.js';

@Injectable()
export class DocumentParserService implements OnModuleDestroy {
  private readonly ocrWorkers = new Map<string, Promise<Tesseract.Worker>>();

  async extractText(
    buffer: Buffer,
    mimeType: string,
    language = 'eng',
  ): Promise<string> {
    if (buffer.length === 0) {
      throw new BadRequestException('The document is empty');
    }

    const normalizedMimeType = mimeType.split(';', 1)[0].toLowerCase();

    switch (normalizedMimeType) {
      case 'text/plain':
        return buffer.toString('utf8').trim();
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return this.extractDocxText(buffer);
      case 'application/pdf':
        return this.extractPdfText(buffer);
      case 'image/png':
      case 'image/jpeg':
      case 'image/webp':
      case 'image/bmp':
      case 'image/tiff':
        return this.extractImageText(buffer, language);
      default:
        throw new UnsupportedMediaTypeException(
          `Unsupported document type: ${normalizedMimeType}`,
        );
    }
  }

  async onModuleDestroy(): Promise<void> {
    const workers = await Promise.all(this.ocrWorkers.values());
    this.ocrWorkers.clear();
    await Promise.all(workers.map((worker) => worker.terminate()));
  }

  private async extractDocxText(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value.trim();
    } catch (error) {
      throw new BadRequestException('Could not read the DOCX document', {
        cause: error,
      });
    }
  }

  private async extractPdfText(buffer: Buffer): Promise<string> {
    const loadingTask = getDocument({ data: Uint8Array.from(buffer) });

    try {
      const document = await loadingTask.promise;
      const pages: string[] = [];

      for (
        let pageNumber = 1;
        pageNumber <= document.numPages;
        pageNumber += 1
      ) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) =>
            'str' in item ? `${item.str}${item.hasEOL ? '\n' : ' '}` : '',
          )
          .join('')
          .trim();
        pages.push(pageText);
      }

      return pages.filter(Boolean).join('\n').trim();
    } catch (error) {
      throw new BadRequestException('Could not read the PDF document', {
        cause: error,
      });
    } finally {
      await loadingTask.destroy();
    }
  }

  private async extractImageText(
    buffer: Buffer,
    language: string,
  ): Promise<string> {
    const worker = await this.getOcrWorker(language);
    const result = await worker.recognize(buffer);
    return result.data.text.trim();
  }

  private getOcrWorker(language: string): Promise<Tesseract.Worker> {
    const existingWorker = this.ocrWorkers.get(language);
    if (existingWorker) {
      return existingWorker;
    }

    const workerPromise = Tesseract.createWorker(language).catch((error) => {
      this.ocrWorkers.delete(language);
      throw error;
    });
    this.ocrWorkers.set(language, workerPromise);
    return workerPromise;
  }
}
