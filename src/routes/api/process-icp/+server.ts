import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import Anthropic from '@anthropic-ai/sdk';
import { ANTHROPIC_API_KEY } from '$env/static/private';
import { readFileSync } from 'fs';
import { resolve } from 'path';

export const POST: RequestHandler = async () => {
  const docPath = resolve('static/docs/arcsa-context.md');
  let contextText: string;
  try {
    contextText = readFileSync(docPath, 'utf-8');
  } catch {
    error(500, 'No se encontró static/docs/arcsa-context.md en el servidor');
  }

  const prompt = `Eres un estratega de marketing especialista en definir Ideal Customer Profiles (ICP).
Analiza el siguiente documento de contexto de negocio e ICP y extrae el perfil del cliente ideal.

DOCUMENTO DE CONTEXTO:
${contextText.slice(0, 10000)}

Basándote ÚNICAMENTE en la información del documento (no inventes ni asumas datos que no estén ahí), genera un ICP estructurado.
Si algún campo no tiene información suficiente, ponlo como "No especificado en los documentos".
Responde ÚNICAMENTE con JSON válido, sin markdown, sin texto adicional:
{
  "nombre": "nombre descriptivo del segmento",
  "edad": "rango de edad",
  "ubicacion": "ubicación geográfica",
  "ingresos": "rango de ingresos anuales",
  "industria": "descripción del perfil profesional",
  "dolores": ["dolor 1", "dolor 2", "dolor 3", "dolor 4", "dolor 5"],
  "motivaciones": ["motivación 1", "motivación 2", "motivación 3", "motivación 4"],
  "redes": ["red 1", "red 2", "red 3"],
  "contenido": ["tipo 1", "tipo 2", "tipo 3", "tipo 4"],
  "keywords": ["keyword 1", "keyword 2", "keyword 3", "keyword 4", "keyword 5", "keyword 6"],
  "tono": ["tono 1", "tono 2", "tono 3"],
  "evitar": ["evitar 1", "evitar 2", "evitar 3"],
  "promesa": "promesa de valor en una oración",
  "objeciones": ["objeción 1", "objeción 2", "objeción 3", "objeción 4"]
}`;

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1500,
    messages: [{ role: 'user', content: prompt }],
  });

  const rawText = (message.content[0] as { type: string; text: string }).text
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();

  let icpData: unknown;
  try {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start === -1 || end === -1) error(500, 'Claude no devolvió JSON válido');
    icpData = JSON.parse(rawText.substring(start, end + 1));
  } catch {
    error(500, 'Claude no devolvió JSON válido');
  }

  return json({
    icp: icpData,
    negocio_texto: contextText.slice(0, 6000),
  });
};
