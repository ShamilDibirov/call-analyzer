import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { openai } from '@ai-sdk/openai';
import { embedMany } from 'ai';

@Injectable()
export class EmbeddingService {
  private readonly localDimension = 256;

  constructor(private readonly configService: ConfigService) {}

  get modelVersion() {
    if (this.shouldUseOpenAi()) {
      return `openai:${this.configService.get<string>('OPENAI_EMBEDDING_MODEL', 'text-embedding-3-small')}`;
    }

    return 'local-hash-embedding-v1';
  }

  async embedTexts(values: string[]): Promise<number[][]> {
    if (values.length === 0) {
      return [];
    }

    if (this.shouldUseOpenAi()) {
      const result = await embedMany({
        model: openai.embedding(
          this.configService.get<string>(
            'OPENAI_EMBEDDING_MODEL',
            'text-embedding-3-small',
          ),
        ),
        values,
      });
      return result.embeddings;
    }

    return values.map((value) => this.hashEmbedding(value));
  }

  private shouldUseOpenAi() {
    return (
      this.configService.get<string>('EMBEDDING_PROVIDER', 'openai') ===
        'openai' && Boolean(this.configService.get<string>('OPENAI_API_KEY'))
    );
  }

  private hashEmbedding(value: string) {
    const vector = new Array<number>(this.localDimension).fill(0);
    const tokens = value
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 1);

    const features = [...tokens];
    for (let index = 0; index < tokens.length - 1; index += 1) {
      features.push(`${tokens[index]}_${tokens[index + 1]}`);
    }

    for (const feature of features) {
      const hash = this.hashString(feature);
      const bucket = Math.abs(hash) % this.localDimension;
      vector[bucket] += hash < 0 ? -1 : 1;
    }

    const norm = Math.sqrt(vector.reduce((sum, item) => sum + item * item, 0));
    return norm === 0 ? vector : vector.map((item) => item / norm);
  }

  private hashString(value: string) {
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
      hash = (hash << 5) - hash + value.charCodeAt(index);
      hash |= 0;
    }
    return hash;
  }
}
