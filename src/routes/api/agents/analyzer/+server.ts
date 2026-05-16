import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ANTHROPIC_API_KEY } from '$env/static/private';
import Anthropic from '@anthropic-ai/sdk';

type VideoInput = {
  titulo: string;
  views: number;
  likes: number;
  comentarios: number;
  descripcion: string;
  keyword: string;
};

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const { videos, icp, negocio_texto } = body as {
    videos: VideoInput[];
    icp: Record<string, unknown>;
    negocio_texto?: string;
  };

  if (!videos?.length) error(400, 'Se requieren videos para analizar');

  const nicho = String(icp?.industria ?? icp?.nombre ?? 'el nicho');

  const videoList = videos
    .slice(0, 20)
    .map((v, i) =>
      `[${i + 1}] "${v.titulo}" — ${v.views.toLocaleString()} views, ${v.likes.toLocaleString()} likes\nDescripción: ${v.descripcion.slice(0, 200)}`
    )
    .join('\n\n');

  const negocioSection = negocio_texto?.trim()
    ? `\nDOCUMENTO DEL NEGOCIO:\n${negocio_texto.slice(0, 3000)}\n`
    : '';

  const icpSection = `\nDOCUMENTO DEL ICP:\n${JSON.stringify(icp, null, 2).slice(0, 2000)}\n`;

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4000,
    system: 'Eres un experto en contenido viral de TikTok y estrategia de contenido. Responde ÚNICAMENTE con JSON válido, sin markdown, sin backticks, sin explicaciones.',
    messages: [{
      role: 'user',
      content: `Eres un experto en contenido viral de TikTok. Analiza estos videos virales del nicho ${nicho}.

Tienes dos documentos de contexto:
${negocioSection}${icpSection}

VIDEOS VIRALES ENCONTRADOS:
${videoList}

Tu trabajo es:
1. Identificar los 3 patrones más repetidos que hacen virales estos videos.
2. Generar 5 ideas de video que conecten LO QUE HACE ESTE NEGOCIO con LO QUE NECESITA ESTE CLIENTE. Cada idea debe ser un video que el negocio pueda crear y que al mismo tiempo hable directamente al cliente ideal. No generes ideas de contenido genérico — cada idea debe mencionar explícitamente el producto o servicio del negocio como la solución al dolor del ICP. IMPORTANTE: El script de cada idea NO debe exceder 100 palabras en total entre apertura, desarrollo y cierre. Sé conciso.

Responde ÚNICAMENTE con este JSON exacto sin markdown ni backticks:

{"patrones":["patrón 1 detallado","patrón 2 detallado","patrón 3 detallado"],"ideas":[{"tipo_video":"reel 60s","red_social":"TikTok","objetivo":"conversión","icp_conexion":"razón","personaje":"descripción","hook":"primeras 2 oraciones exactas","script":{"apertura":"seg 0-5","desarrollo":"seg 5-45","cierre":"seg 45-60"},"prompt_visual":"descripción para Higgsfield o HeyGen","por_que_funciona":"conexión con patrones y ICP"}]}`,
    }],
  });

  const raw = message.content[0].type === 'text' ? message.content[0].text : '';
  console.log('[analyzer] raw length:', raw.length, '| stop_reason:', message.stop_reason);

  const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').replace(/[\r\n]/g, ' ').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    error(502, `Analyzer no devolvió JSON: ${raw.slice(0, 300)}`);
  }

  let parsed: { patrones: string[]; ideas: unknown[] };
  try {
    parsed = JSON.parse(cleaned.substring(start, end + 1));
  } catch (e) {
    console.error('[analyzer] JSON parse error:', (e as Error).message);
    console.error('[analyzer] raw snippet:', cleaned.slice(0, 500));
    error(502, `Error parseando respuesta del LLM: ${(e as Error).message}`);
  }

  return json({
    patrones: parsed.patrones ?? [],
    ideas: parsed.ideas ?? [],
    nicho,
  });
};
