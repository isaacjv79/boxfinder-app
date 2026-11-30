import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { AnthropicImageMime } from '../common/image.util';

export interface ItemAnalysis {
  name: string;
  description: string;
  category: string;
  tags: string[];
  confidence: number;
}

export const DEFAULT_VISION_MODEL = 'claude-haiku-5-5';

const PROMPT = `Analiza este objeto para un inventario domestico.

Tu tarea es identificar el objeto en la imagen y proporcionar informacion util para encontrarlo despues.

Responde SOLO con un JSON valido (sin markdown, sin explicaciones adicionales) con este formato exacto:
{
  "name": "nombre especifico del objeto (ej: 'Sueter azul de lana', 'Adorno navideño de reno')",
  "description": "descripcion breve de 1-2 oraciones describiendo el objeto",
  "category": "una de: ropa, decoracion, herramientas, electronica, libros, juguetes, cocina, documentos, deportes, jardin, otro",
  "tags": ["array", "de", "palabras", "clave", "para", "busqueda"],
  "confidence": 0.95
}

IMPORTANTE:
- El nombre debe ser especifico y descriptivo
- Los tags deben incluir color, material, uso, temporada si aplica
- La confianza (confidence) es un numero entre 0 y 1
- Responde SOLO el JSON, sin backticks ni markdown`;

@Injectable()
export class VisionService {
  private readonly logger = new Logger(VisionService.name);
  private readonly client: Anthropic | null;
  private readonly model: string;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('ANTHROPIC_API_KEY');
    this.model =
      this.configService.get<string>('VISION_MODEL') || DEFAULT_VISION_MODEL;
    this.client = apiKey
      ? new Anthropic({ apiKey, timeout: 30_000, maxRetries: 1 })
      : null;
    if (!this.client) {
      this.logger.warn(
        'ANTHROPIC_API_KEY no configurada: los artículos se guardarán sin análisis de IA',
      );
    }
  }

  /**
   * Devuelve el análisis o `null` si no hay IA disponible o falló.
   * Nunca registra datos de la imagen.
   */
  async analyzeImage(
    imageBase64: string,
    mediaType: AnthropicImageMime,
  ): Promise<ItemAnalysis | null> {
    if (!this.client) {
      this.logger.warn('Análisis omitido: falta ANTHROPIC_API_KEY');
      return null;
    }
    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mediaType, data: imageBase64 },
              },
              { type: 'text', text: PROMPT },
            ],
          },
        ],
      });

      if (response.stop_reason === 'refusal') {
        this.logger.warn(`Análisis rechazado por el modelo ${this.model}`);
        return null;
      }

      const textBlock = response.content.find((b) => b.type === 'text');
      if (!textBlock || textBlock.type !== 'text') {
        this.logger.error(
          `Respuesta sin texto del modelo ${this.model} (stop_reason=${response.stop_reason})`,
        );
        return null;
      }
      const analysis = parseAnalysis(textBlock.text);
      if (!analysis) {
        this.logger.error(`Respuesta no parseable del modelo ${this.model}`);
        return null;
      }
      return analysis;
    } catch (error) {
      const status =
        error instanceof Anthropic.APIError ? ` (HTTP ${error.status})` : '';
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Falló el análisis con ${this.model}${status}: ${message.slice(0, 300)}`,
      );
      return null;
    }
  }
}

export function parseAnalysis(text: string): ItemAnalysis | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const raw = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
    const tags = Array.isArray(raw.tags)
      ? raw.tags
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [];
    const confidence =
      typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)
        ? Math.min(1, Math.max(0, raw.confidence))
        : null;
    return {
      name: raw.name.trim(),
      description: typeof raw.description === 'string' ? raw.description : '',
      category: typeof raw.category === 'string' ? raw.category : 'otro',
      tags,
      confidence: confidence ?? 0,
    };
  } catch {
    return null;
  }
}
