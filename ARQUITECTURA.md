# Máquina de Contenido — Arquitectura de la Plataforma

> Pipeline de IA para generar ideas de contenido viral personalizadas, basado en documentos reales del negocio y del cliente ideal.

---

## Visión general

La plataforma convierte dos documentos (negocio + ICP) en ideas de video concretas y accionables para TikTok, con scripts, hooks y prompts visuales listos para producir.

```
Documentos → ICP estructurado → Videos virales del nicho → Patrones + Ideas de video
```

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend + routing | SvelteKit 5 (runes: `$state`, `$derived`) |
| Lenguaje | TypeScript estricto |
| Modelos de IA | Claude Haiku 4.5 (tareas ligeras), Claude Sonnet 4.6 (ICP) |
| Scraping | Apify — `clockworks/tiktok-scraper` |
| Persistencia entre páginas | `localStorage` |
| Extracción de documentos | `pdf-parse` (PDF), `mammoth` (DOCX) |
| Estilos | CSS puro inline (dark theme, grid layout) |

---

## Flujo completo paso a paso

### Paso 1 — Onboarding: subida de documentos (`/`)

El usuario sube **dos archivos separados**:

- **Documento del negocio**: pitch deck, descripción de servicios, one-pager (PDF / DOCX / TXT / MD)
- **Documento del ICP**: buyer persona, research de audiencia, perfil del cliente ideal

Opcionalmente puede añadir contexto libre en texto ("enfocarse en clientes con visa", etc.).

Al presionar "Procesar", el frontend envía un `multipart/form-data` al servidor con campos `negocio` e `icp`.

---

### API: `/api/process-icp` (POST)

**Input:** `FormData` con campos `negocio` (File), `icp` (File), `extra` (string opcional)

**Lo que hace:**
1. Extrae texto de ambos archivos en paralelo (`Promise.all`)
   - PDF → `pdf-parse`
   - DOCX → `mammoth`
   - TXT/MD → buffer UTF-8
2. Usa **solo el texto del ICP** como input para Claude Sonnet 4.6
3. Claude devuelve un objeto JSON estructurado con 14 campos del perfil del cliente

**Output:**
```json
{
  "icp": { "nombre": "...", "edad": "...", "dolores": [...], ... },
  "negocio_texto": "primeros 6000 caracteres del doc del negocio"
}
```

**Persistencia en `localStorage`:**
- `icp_data` → el objeto ICP completo
- `negocio_texto` → el texto del negocio (usado más adelante por el Analyzer)

---

### Paso 2 — Revisión del ICP (`/icp-result`)

Muestra el ICP estructurado en tarjetas:
- Perfil demográfico (edad, ingresos, ubicación, industria)
- Dolores principales
- Motivaciones y aspiraciones
- Comportamiento digital (redes, tipo de contenido)
- Keywords del nicho
- Tono de comunicación (usar / evitar)
- Objeciones comunes

Acciones disponibles:
- Exportar como JSON
- Exportar como Markdown
- **Activar Agente Researcher** → dispara la búsqueda en TikTok

---

### API: `/api/agents/researcher` (POST)

**Input:** `{ icp: ICPData }`

**Lo que hace:**

**Etapa 1 — Generación de queries (Haiku):**
- Recibe el ICP y genera 3 queries de búsqueda para TikTok
- Considera: nicho/industria, keywords del ICP, país/mercado
- Output: `{ tiktok_queries: string[], market: string, idioma: string }`

**Etapa 2 — Scraping en Apify:**
- Actor: `clockworks/tiktok-scraper`
- Endpoint: `run-sync-get-dataset-items` (una sola llamada HTTP, sin polling)
- Timeout: 90 segundos
- Parámetros: `resultsPerPage: 15`, últimos 60 días, ordenado por relevancia
- Cache en memoria: si el mismo ICP ya fue buscado, devuelve resultado sin llamar a Apify

**Etapa 3 — Normalización:**
- Convierte el formato crudo de TikTok al schema interno `UnifiedPost`
- Campos: título, URL, views, likes, comentarios, shares, saves, followers, duración, thumbnail, descripción, autor, fecha

**Etapa 4 — Detección de idioma (Haiku):**
- Un solo llamado en batch para todos los videos
- Añade campo `idioma` a cada post (es / en / other)

**Output:**
```json
{
  "videos": [...],
  "ttCount": 15,
  "keywords": ["query1", "query2", "query3"],
  "platform_status": { "tiktok": "ok" }
}
```

---

### Paso 3 — Resultados del Researcher (`/researcher-results`)

Muestra:
- Barra de estadísticas: total de videos, total de views, engagement promedio, top plataforma
- Cards de video con thumbnail, título, métricas (views / likes / comentarios / shares), URL, autor, keyword

Acción principal: **"Analizar videos y generar ideas"** → activa el Analyzer

---

### API: `/api/agents/analyzer` (POST)

**Input:**
```json
{
  "videos": [...],
  "icp": { ... },
  "negocio_texto": "descripción del negocio..."
}
```

**Lo que hace:**
- Construye un prompt para Claude Haiku 4.5 con:
  - Lista de hasta 20 videos virales (título, views, likes, descripción)
  - `DOCUMENTO DEL NEGOCIO` (primeros 3000 chars)
  - `DOCUMENTO DEL ICP` (primeros 2000 chars del JSON estructurado)
- Pide a Claude:
  1. Identificar los 3 patrones que hacen virales esos videos
  2. Generar 5 ideas de video que conecten el negocio con el ICP, cada una con script ≤100 palabras

**Output:**
```json
{
  "patrones": ["patrón 1", "patrón 2", "patrón 3"],
  "ideas": [
    {
      "tipo_video": "reel 60s",
      "red_social": "TikTok",
      "objetivo": "conversión",
      "icp_conexion": "por qué conecta con el cliente ideal",
      "personaje": "quién aparece en el video",
      "hook": "primeras 2 oraciones del video",
      "script": {
        "apertura": "seg 0-5",
        "desarrollo": "seg 5-45",
        "cierre": "seg 45-60"
      },
      "prompt_visual": "descripción para Higgsfield o HeyGen",
      "por_que_funciona": "conexión con patrones y ICP"
    }
  ],
  "nicho": "nombre del nicho derivado del ICP"
}
```

---

### Paso 4 — Resultados del Analyzer (`/analyzer-results`)

Muestra:
- 3 tarjetas de patrones virales (íconos: 🎣 🧱 🎯)
- 5 tarjetas de ideas de video, expandibles, con:
  - Hook siempre visible
  - Script desglosado en apertura / desarrollo / cierre (bordes de colores)
  - Prompt visual para herramientas de video IA
  - Razón de por qué funciona

Acciones:
- Exportar todo como JSON
- **"Pasar al Prompt Engineer"** → guarda en `localStorage.prompt_engineer_data` y navega a `/prompt-engineer`

---

## Diagrama de datos en localStorage

```
localStorage
├── icp_data          → ICPData (JSON) — generado por /api/process-icp
├── negocio_texto     → string — primeros 6000 chars del doc del negocio
├── researcher_results → { videos, ttCount, keywords, platform_status }
├── analyzer_results  → { patrones, ideas, nicho }
└── prompt_engineer_data → datos para el siguiente paso (pendiente)
```

---

## Diagrama de agentes

```
┌─────────────────────────────────────────────────────────────────┐
│                        MÁQUINA DE CONTENIDO                      │
│                                                                   │
│  [Doc Negocio]  [Doc ICP]                                        │
│       │              │                                            │
│       └──────┬───────┘                                           │
│              ▼                                                    │
│     /api/process-icp                                             │
│     Claude Sonnet 4.6                                            │
│     → ICP estructurado (14 campos)                               │
│              │                                                    │
│              ▼                                                    │
│     /api/agents/researcher                                       │
│     ├─ Haiku: ICP → 3 queries TikTok                            │
│     ├─ Apify: clockworks/tiktok-scraper                         │
│     └─ Haiku: detección de idioma en batch                      │
│              │                                                    │
│              ▼                                                    │
│     /api/agents/analyzer                                         │
│     ├─ Input: videos + ICP + negocio_texto                      │
│     ├─ Haiku: analiza patrones virales                          │
│     └─ Haiku: genera 5 ideas de video específicas               │
│              │                                                    │
│              ▼                                                    │
│     /prompt-engineer  (pendiente)                                │
└─────────────────────────────────────────────────────────────────┘
```

---

## Decisiones de diseño clave

| Decisión | Razón |
|---|---|
| `run-sync-get-dataset-items` en Apify | Elimina polling — una sola llamada HTTP espera hasta que el actor termina |
| Cache en memoria (`Map`) | Evita llamadas duplicadas a Apify con el mismo ICP en la misma sesión del servidor |
| Haiku para queries e idioma, Sonnet para ICP | Haiku es 10x más barato; Sonnet solo donde se necesita razonamiento más profundo |
| `indexOf('{')` + `lastIndexOf('}')` para parsear JSON | Claude a veces envuelve el JSON en markdown — este método extrae el JSON limpiamente sin importar el wrapping |
| `localStorage` para persistencia entre páginas | SvelteKit SSR complica el estado compartido entre rutas — localStorage es simple y funciona |
| Dos documentos separados (negocio + ICP) | Permite que el Analyzer tenga contexto de LO QUE VENDE el negocio Y LO QUE NECESITA el cliente, generando ideas que los conectan explícitamente |

---

## Próximo paso: `/prompt-engineer`

Página pendiente de implementar. Recibirá `prompt_engineer_data` de localStorage (patrones + ideas del Analyzer) y permitirá refinar y exportar los prompts de cada idea de video para producción.
