<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  type Script = { apertura: string; desarrollo: string; cierre: string };
  type Idea = {
    tipo_video: string;
    red_social: string;
    objetivo: string;
    icp_conexion: string;
    personaje: string;
    hook: string;
    script: Script;
    prompt_visual: string;
    por_que_funciona: string;
  };

  let patrones = $state<string[]>([]);
  let ideas = $state<Idea[]>([]);
  let nicho = $state('');
  let expandedIdea = $state<number | null>(null);

  onMount(() => {
    const stored = localStorage.getItem('analyzer_results');
    if (!stored) { goto('/researcher-results'); return; }
    try {
      const data = JSON.parse(stored);
      patrones = data.patrones ?? [];
      ideas = data.ideas ?? [];
      nicho = data.nicho ?? '';
    } catch {
      goto('/researcher-results');
    }
  });

  function downloadJSON() {
    const blob = new Blob(
      [JSON.stringify({ nicho, patrones, ideas }, null, 2)],
      { type: 'application/json' }
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ideas_contenido_${nicho.replace(/\s+/g, '_')}.json`;
    a.click();
  }

  function goToPromptEngineer() {
    const payload = JSON.stringify({ nicho, patrones, ideas });
    localStorage.setItem('prompt_engineer_data', payload);
    window.location.href = '/prompt-engineer';
  }

  const PATRON_ICONS = ['🎣', '🧱', '🎯'];
  const TIPO_COLORS: Record<string, string> = {
    'reel': '#6c63ff', 'tutorial': '#059669', 'testimonio': '#d97706',
    'antes': '#e1306c', 'storytime': '#69c9d0',
  };
  function tipoColor(tipo: string): string {
    const key = Object.keys(TIPO_COLORS).find(k => tipo.toLowerCase().includes(k));
    return key ? TIPO_COLORS[key] : '#6c63ff';
  }
</script>

<svelte:head>
  <title>Analyzer — Máquina de Contenido</title>
</svelte:head>

<div class="container">

  <!-- HEADER -->
  <div class="page-header">
    <div class="header-top">
      <a href="/researcher-results" class="back-link">← Volver a resultados</a>
      <div class="badge-analyzer"><span class="badge-dot"></span>Agente Analyzer</div>
    </div>
    <h1>Ideas de contenido<br><span>para {nicho}</span></h1>
    <p class="subtitle">Basado en el análisis de patrones virales detectados en TikTok</p>
  </div>

  <!-- PATRONES -->
  {#if patrones.length > 0}
    <div class="section-label">🔬 Patrones virales detectados</div>
    <div class="patrones-grid">
      {#each patrones as patron, i}
        <div class="patron-card">
          <div class="patron-icon">{PATRON_ICONS[i] ?? '📌'}</div>
          <div class="patron-num">Patrón {i + 1}</div>
          <div class="patron-text">{patron}</div>
        </div>
      {/each}
    </div>
  {/if}

  <!-- IDEAS -->
  {#if ideas.length > 0}
    <div class="section-label" style="margin-top:48px">💡 Ideas de video generadas</div>
    <div class="ideas-list">
      {#each ideas as idea, i}
        {@const color = tipoColor(idea.tipo_video)}
        <div class="idea-card">
          <!-- IDEA HEADER -->
          <div class="idea-header">
            <div class="idea-meta">
              <span class="idea-num">#{i + 1}</span>
              <span class="tipo-badge" style="background:{color}22;border-color:{color}44;color:{color}">{idea.tipo_video}</span>
              <span class="red-badge">{idea.red_social}</span>
              <span class="obj-badge" class:conversion={idea.objetivo?.includes('convers')}>{idea.objetivo}</span>
            </div>
            <button class="expand-btn" onclick={() => expandedIdea = expandedIdea === i ? null : i}>
              {expandedIdea === i ? '▲ Cerrar' : '▼ Ver completo'}
            </button>
          </div>

          <!-- HOOK (siempre visible) -->
          <div class="hook-block">
            <div class="block-label">🎣 Hook de apertura</div>
            <div class="hook-text">"{idea.hook}"</div>
          </div>

          <!-- EXPANDIBLE -->
          {#if expandedIdea === i}
            <div class="idea-expanded">

              <div class="two-col">
                <div class="info-block">
                  <div class="block-label">🎭 Personaje</div>
                  <div class="block-text">{idea.personaje}</div>
                </div>
                <div class="info-block">
                  <div class="block-label">🤝 Conexión con ICP</div>
                  <div class="block-text">{idea.icp_conexion}</div>
                </div>
              </div>

              <div class="script-block">
                <div class="block-label">📝 Script completo</div>
                <div class="script-parts">
                  <div class="script-part apertura">
                    <span class="script-tag">Apertura (0–5s)</span>
                    <p>{idea.script?.apertura}</p>
                  </div>
                  <div class="script-part desarrollo">
                    <span class="script-tag">Desarrollo (5–45s)</span>
                    <p>{idea.script?.desarrollo}</p>
                  </div>
                  <div class="script-part cierre">
                    <span class="script-tag">Cierre / CTA (45–60s)</span>
                    <p>{idea.script?.cierre}</p>
                  </div>
                </div>
              </div>

              <div class="info-block full">
                <div class="block-label">🎬 Prompt visual (Higgsfield / HeyGen)</div>
                <div class="block-text prompt-visual">{idea.prompt_visual}</div>
              </div>

              <div class="info-block full why-block">
                <div class="block-label">✅ Por qué funciona</div>
                <div class="block-text">{idea.por_que_funciona}</div>
              </div>

            </div>
          {/if}

        </div>
      {/each}
    </div>
  {/if}

  <!-- EMPTY STATE -->
  {#if ideas.length === 0 && patrones.length === 0}
    <div class="empty-state">
      <div class="empty-icon">🤔</div>
      <div class="empty-title">Sin análisis disponible</div>
      <a href="/researcher-results" class="back-btn">← Volver</a>
    </div>
  {/if}

  <!-- FOOTER ACTIONS -->
  {#if ideas.length > 0}
    <div class="footer-actions">
      <a href="/researcher-results" class="ghost-btn">← Volver</a>
      <button class="sec-btn" onclick={downloadJSON}>⬇️ Exportar todo como JSON</button>
      <button class="primary-btn" onclick={goToPromptEngineer}>⚡ Pasar al Prompt Engineer →</button>
    </div>
  {/if}

</div>

<style>
  :global(*, *::before, *::after) { box-sizing: border-box; margin: 0; padding: 0; }
  :global(:root) {
    --bg: #0B2855; --bg2: #0E2B66; --bg3: #0d2450; --bg4: #122d6b;
    --surface: #0E2B66; --surface2: #122d6b;
    --border: rgba(255,255,255,0.08); --border-hover: rgba(43,162,175,0.4);
    --accent: #2BA2AF; --accent2: #3dbdcc; --accent-glow: rgba(43,162,175,0.15);
    --green: #25D366; --green-glow: rgba(37,211,102,0.15); --red: #f87171;
    --text: #EEECE6; --text2: #F2F1ED; --muted: #ACACAC; --muted2: #6b7280;
    --font-display: 'Cinzel', serif; --font-body: 'Raleway', sans-serif;
  }
  :global(body) {
    background: #0B2855; color: var(--text); font-family: var(--font-body);
    min-height: 100vh; overflow-x: hidden;
  }
  :global(body)::before {
    content: ''; position: fixed; inset: 0;
    background-image: linear-gradient(rgba(43,162,175,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(43,162,175,0.04) 1px, transparent 1px);
    background-size: 60px 60px; pointer-events: none; z-index: 0;
  }
  :global(body)::after {
    content: ''; position: fixed; top: -200px; left: 50%; transform: translateX(-50%);
    width: 800px; height: 600px;
    background: radial-gradient(ellipse, rgba(43,162,175,0.08) 0%, transparent 70%);
    pointer-events: none; z-index: 0;
  }

  .container { position: relative; z-index: 1; max-width: 900px; margin: 0 auto; padding: 48px 24px 100px; }

  /* HEADER */
  .page-header { margin-bottom: 48px; animation: fadeUp 0.5s ease both; }
  .header-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
  .back-link { font-size: 13px; color: var(--muted); text-decoration: none; transition: color 0.2s; }
  .back-link:hover { color: var(--text); }
  .badge-analyzer { display: inline-flex; align-items: center; gap: 6px; background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.3); border-radius: 100px; padding: 4px 14px; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; color: var(--accent2); text-transform: uppercase; }
  .badge-dot { width: 6px; height: 6px; background: var(--accent2); border-radius: 50%; animation: pulse 2s ease infinite; }
  h1 { font-family: 'Cinzel', serif; font-size: clamp(26px, 4vw, 40px); font-weight: 700; line-height: 1.15; letter-spacing: 0.02em; margin-bottom: 12px; }
  h1 span { background: linear-gradient(135deg, var(--accent2), var(--accent)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
  .subtitle { font-size: 14px; color: var(--muted); line-height: 1.7; }

  /* SECTION LABEL */
  .section-label { font-family: 'Cinzel', serif; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent2); margin-bottom: 16px; }

  /* PATRONES */
  .patrones-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; animation: fadeUp 0.5s 0.05s ease both; }
  @media (max-width: 700px) { .patrones-grid { grid-template-columns: 1fr; } }
  .patron-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 8px; transition: border-color 0.2s; }
  .patron-card:hover { border-color: var(--border-hover); }
  .patron-icon { font-size: 24px; }
  .patron-num { font-family: 'Cinzel', serif; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent2); }
  .patron-text { font-size: 13px; line-height: 1.6; color: var(--text); }

  /* IDEAS */
  .ideas-list { display: flex; flex-direction: column; gap: 16px; }

  .idea-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 20px; animation: fadeUp 0.5s ease both; transition: border-color 0.2s; }
  .idea-card:hover { border-color: var(--border-hover); }

  .idea-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
  .idea-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .idea-num { font-family: 'Cinzel', serif; font-size: 13px; font-weight: 700; color: var(--accent2); }
  .tipo-badge { border: 1px solid; border-radius: 100px; padding: 3px 12px; font-size: 11px; font-weight: 600; }
  .red-badge { background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.3); color: var(--accent2); border-radius: 100px; padding: 3px 12px; font-size: 11px; font-weight: 600; }
  .obj-badge { background: var(--surface2); border: 1px solid var(--border); color: var(--muted); border-radius: 100px; padding: 3px 12px; font-size: 11px; }
  .obj-badge.conversion { background: rgba(37,211,102,0.12); border-color: rgba(37,211,102,0.25); color: var(--green); }
  .expand-btn { background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 6px 16px; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; color: var(--muted); cursor: pointer; transition: all 0.2s; white-space: nowrap; }
  .expand-btn:hover { border-color: var(--border-hover); color: var(--text); }

  /* HOOK */
  .hook-block { background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.2); border-radius: 10px; padding: 14px 16px; }
  .block-label { font-family: 'Cinzel', serif; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--accent2); margin-bottom: 6px; }
  .hook-text { font-family: 'Cinzel', serif; font-size: 14px; font-weight: 600; line-height: 1.5; color: var(--text); font-style: italic; }

  /* EXPANDED */
  .idea-expanded { margin-top: 16px; display: flex; flex-direction: column; gap: 14px; border-top: 1px solid var(--border); padding-top: 16px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  @media (max-width: 600px) { .two-col { grid-template-columns: 1fr; } }
  .info-block { background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
  .info-block.full { grid-column: 1 / -1; }
  .block-text { font-size: 13px; line-height: 1.6; color: var(--text); }
  .prompt-visual { font-family: monospace; font-size: 12px; color: var(--accent2); }

  /* SCRIPT */
  .script-block { background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .script-parts { display: flex; flex-direction: column; gap: 12px; margin-top: 10px; }
  .script-part { border-left: 3px solid; padding-left: 12px; }
  .script-part.apertura { border-color: #f59e0b; }
  .script-part.desarrollo { border-color: var(--accent); }
  .script-part.cierre { border-color: var(--green); }
  .script-tag { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); display: block; margin-bottom: 4px; }
  .script-part p { font-size: 13px; line-height: 1.6; color: var(--text); }

  .why-block { background: rgba(37,211,102,0.07); border-color: rgba(37,211,102,0.18); }

  /* EMPTY */
  .empty-state { text-align: center; padding: 80px 24px; }
  .empty-icon { font-size: 48px; margin-bottom: 16px; }
  .empty-title { font-family: 'Cinzel', serif; font-size: 20px; font-weight: 700; margin-bottom: 24px; letter-spacing: 0.04em; }
  .back-btn { display: inline-flex; align-items: center; background: var(--accent); color: white; text-decoration: none; border-radius: 100px; padding: 12px 24px; font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }

  /* FOOTER */
  .footer-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-top: 48px; }
  .ghost-btn { display: flex; align-items: center; padding: 12px 20px; border: 1px solid var(--border); border-radius: 100px; color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-decoration: none; transition: all 0.2s; white-space: nowrap; }
  .ghost-btn:hover { border-color: var(--border-hover); color: var(--text); }
  .sec-btn { background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 12px 20px; color: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.2s; }
  .sec-btn:hover { background: var(--accent-glow); border-color: var(--border-hover); }
  .primary-btn { background: var(--accent); border: none; border-radius: 100px; padding: 12px 28px; color: white; font-family: 'Cinzel', serif; font-size: 13px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.25s; }
  .primary-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(43,162,175,0.35); background: var(--accent2); }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
</style>
