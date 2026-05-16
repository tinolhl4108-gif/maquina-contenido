<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  type ICPData = {
    nombre: string;
    edad: string;
    ubicacion: string;
    ingresos: string;
    industria: string;
    dolores: string[];
    motivaciones: string[];
    redes: string[];
    contenido: string[];
    keywords: string[];
    tono: string[];
    evitar: string[];
    promesa: string;
    objeciones: string[];
  };

  let icp = $state<ICPData | null>(null);
  let researcherState = $state<'idle' | 'loading' | 'done' | 'error'>('idle');
  let researcherMsg = $state('');
  let elapsed = $state(0);
  let elapsedTimer: ReturnType<typeof setInterval> | null = null;

  onMount(() => {
    const stored = localStorage.getItem('icp_data');
    if (!stored) {
      goto('/');
      return;
    }
    try {
      icp = JSON.parse(stored);
    } catch {
      goto('/');
    }
  });

  function copyJSON() {
    if (!icp) return;
    navigator.clipboard.writeText(JSON.stringify(icp, null, 2));
    showToast('JSON copiado ✓');
  }

  function downloadMD() {
    if (!icp) return;
    const d = icp;
    const md = `# ICP — ${d.nombre}\n_Máquina de Contenido_\n\n---\n\n## Perfil demográfico\n- **Edad:** ${d.edad}\n- **Ubicación:** ${d.ubicacion}\n- **Ingresos:** ${d.ingresos}\n- **Industria:** ${d.industria}\n\n## Dolores principales\n${d.dolores.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n## Motivaciones\n${d.motivaciones.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n## Comportamiento digital\n- **Redes:** ${d.redes.join(', ')}\n- **Contenido:** ${d.contenido.join(', ')}\n- **Keywords:** ${d.keywords.join(', ')}\n\n## Voz y tono\n- **Tono:** ${d.tono.join(', ')}\n- **Evitar:** ${d.evitar.join(', ')}\n\n## Promesa de valor\n${d.promesa}\n\n## Objeciones comunes\n${d.objeciones.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
    a.download = `ICP_${(d.nombre || 'cliente').replace(/\s+/g, '_')}.md`;
    a.click();
    showToast('Descargando .md ⬇️');
  }

  async function activateResearcher() {
    if (!icp || researcherState === 'loading') return;
    researcherState = 'loading';
    researcherMsg = '';
    elapsed = 0;
    elapsedTimer = setInterval(() => { elapsed += 1; }, 1000);

    try {
      const res = await fetch('/api/agents/researcher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ icp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `Error ${res.status}`);
      clearInterval(elapsedTimer!);
      localStorage.setItem('researcher_results', JSON.stringify(data));
      window.location.href = '/researcher-results';
      return;
    } catch (e) {
      clearInterval(elapsedTimer!);
      researcherState = 'error';
      researcherMsg = e instanceof Error ? e.message : 'Error al iniciar el agente.';
    }
  }

  function showToast(msg: string) {
    const t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:32px;left:50%;transform:translateX(-50%);background:#18181f;border:1px solid #ffffff22;color:#f0f0f8;padding:12px 20px;border-radius:10px;font-size:13px;box-shadow:0 8px 32px #00000066;z-index:9999;white-space:nowrap;';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }
</script>

<svelte:head>
  <title>ICP Activo — Máquina de Contenido</title>
</svelte:head>

{#if icp}
<div class="container">

  <!-- HEADER -->
  <div class="page-header">
    <div class="header-top">
      <a href="/" class="back-link">← Volver</a>
      <div class="badge-active"><span class="badge-dot"></span>ICP Activo</div>
    </div>
    <h1>{icp.nombre}</h1>
    <p class="promesa">{icp.promesa}</p>
  </div>

  <!-- GRID DE TARJETAS -->
  <div class="cards-grid">

    <!-- Perfil demográfico -->
    <div class="card card-wide">
      <div class="card-header">
        <span class="card-icon">🤝</span>
        <span class="card-title">Perfil demográfico</span>
      </div>
      <div class="demo-grid">
        <div class="demo-field">
          <div class="field-label">Edad</div>
          <div class="field-value">{icp.edad}</div>
        </div>
        <div class="demo-field">
          <div class="field-label">Ingresos anuales</div>
          <div class="field-value">{icp.ingresos}</div>
        </div>
        <div class="demo-field">
          <div class="field-label">Ubicación</div>
          <div class="field-value">{icp.ubicacion}</div>
        </div>
        <div class="demo-field">
          <div class="field-label">Industria / Perfil</div>
          <div class="field-value">{icp.industria}</div>
        </div>
      </div>
    </div>

    <!-- Dolores -->
    <div class="card">
      <div class="card-header">
        <span class="card-icon">😣</span>
        <span class="card-title">Dolores principales</span>
      </div>
      <ol class="numbered-list">
        {#each icp.dolores as item, i}
          <li><span class="num">{i + 1}</span>{item}</li>
        {/each}
      </ol>
    </div>

    <!-- Motivaciones -->
    <div class="card">
      <div class="card-header">
        <span class="card-icon">🌟</span>
        <span class="card-title">Motivaciones y aspiraciones</span>
      </div>
      <ol class="numbered-list">
        {#each icp.motivaciones as item, i}
          <li><span class="num">{i + 1}</span>{item}</li>
        {/each}
      </ol>
    </div>

    <!-- Comportamiento digital -->
    <div class="card">
      <div class="card-header">
        <span class="card-icon">📱</span>
        <span class="card-title">Comportamiento digital</span>
      </div>
      <div class="tag-group">
        <div class="tag-label">Redes principales</div>
        <div class="tag-row">
          {#each icp.redes as r}<span class="tag">{r}</span>{/each}
        </div>
      </div>
      <div class="tag-group">
        <div class="tag-label">Tipo de contenido</div>
        <div class="tag-row">
          {#each icp.contenido as c}<span class="tag">{c}</span>{/each}
        </div>
      </div>
    </div>

    <!-- Keywords -->
    <div class="card">
      <div class="card-header">
        <span class="card-icon">🔑</span>
        <span class="card-title">Keywords del nicho</span>
      </div>
      <div class="keywords-wrap">
        {#each icp.keywords as k}<span class="keyword">{k}</span>{/each}
      </div>
    </div>

    <!-- Tono -->
    <div class="card card-wide">
      <div class="card-header">
        <span class="card-icon">🗣️</span>
        <span class="card-title">Tono de comunicación</span>
      </div>
      <div class="tone-row">
        <div class="tone-col">
          <div class="tone-label use">Usar</div>
          <div class="tag-row">
            {#each icp.tono as t}<span class="tag tag-green">{t}</span>{/each}
          </div>
        </div>
        <div class="tone-divider"></div>
        <div class="tone-col">
          <div class="tone-label avoid">Evitar</div>
          <div class="tag-row">
            {#each icp.evitar as e}<span class="tag tag-red">{e}</span>{/each}
          </div>
        </div>
      </div>
    </div>

    <!-- Objeciones -->
    <div class="card card-wide">
      <div class="card-header">
        <span class="card-icon">⚠️</span>
        <span class="card-title">Objeciones comunes</span>
      </div>
      <div class="objections-grid">
        {#each icp.objeciones as obj, i}
          <div class="objection-item">
            <span class="obj-num">{i + 1}</span>
            <span>{obj}</span>
          </div>
        {/each}
      </div>
    </div>

  </div>

  <!-- ACTIVAR AGENTES -->
  <div class="agents-section">
    <div class="agents-header">
      <div class="agents-title">Activar agentes de contenido</div>
      <div class="agents-sub">El ICP está listo — elige con qué agente comenzar</div>
    </div>

    <button
      class="researcher-btn"
      class:loading={researcherState === 'loading'}
      class:success={researcherState === 'done'}
      class:fail={researcherState === 'error'}
      onclick={activateResearcher}
      disabled={researcherState === 'loading'}
    >
      {#if researcherState === 'loading'}
        <span class="spinner"></span>
        <span>Buscando en TikTok e Instagram... ({elapsed}s)</span>
      {:else if researcherState === 'done'}
        <span>✓ Agente activo</span>
      {:else}
        <span>⚡ Activar Agente Researcher</span>
      {/if}
    </button>

    {#if researcherMsg}
      <div class="researcher-msg" class:is-error={researcherState === 'error'}>
        {researcherMsg}
      </div>
    {/if}

    <div class="secondary-actions">
      <button class="sec-btn" onclick={copyJSON}>📋 Exportar ICP como JSON</button>
      <button class="sec-btn" onclick={downloadMD}>📄 Exportar como Markdown</button>
      <a href="/" class="ghost-btn">← Editar ICP</a>
    </div>
  </div>

</div>
{/if}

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
  .badge-active { display: inline-flex; align-items: center; gap: 6px; background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.3); border-radius: 100px; padding: 4px 14px; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; color: var(--accent2); text-transform: uppercase; }
  .badge-dot { width: 6px; height: 6px; background: var(--accent2); border-radius: 50%; animation: pulse 2s ease infinite; }
  h1 { font-family: 'Cinzel', serif; font-size: clamp(28px, 4vw, 44px); font-weight: 700; line-height: 1.15; letter-spacing: 0.02em; margin-bottom: 12px; }
  .promesa { font-size: 15px; color: var(--muted); line-height: 1.7; max-width: 600px; font-weight: 300; }

  /* CARDS GRID */
  .cards-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 40px; }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 20px; animation: fadeUp 0.5s ease both; }
  .card-wide { grid-column: 1 / -1; }
  .card-header { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
  .card-icon { font-size: 18px; }
  .card-title { font-family: 'Cinzel', serif; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--accent2); }

  /* DEMO GRID */
  .demo-grid { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 12px; }
  @media (max-width: 700px) { .demo-grid { grid-template-columns: 1fr 1fr; } }
  .demo-field { background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
  .field-label { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin-bottom: 6px; }
  .field-value { font-size: 13px; line-height: 1.5; }

  /* NUMBERED LIST */
  .numbered-list { list-style: none; }
  .numbered-list li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13px; line-height: 1.5; }
  .numbered-list li:last-child { border-bottom: none; }
  .num { width: 20px; height: 20px; background: var(--surface2); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: var(--accent2); flex-shrink: 0; margin-top: 1px; }

  /* TAGS */
  .tag-group { margin-bottom: 14px; }
  .tag-group:last-child { margin-bottom: 0; }
  .tag-label { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin-bottom: 8px; }
  .tag-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .tag { background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.25); border-radius: 100px; padding: 3px 12px; font-size: 11px; color: var(--accent2); font-weight: 600; }
  .tag-green { background: var(--green-glow); border-color: rgba(37,211,102,0.25); color: var(--green); }
  .tag-red { background: rgba(248,113,113,0.12); border-color: rgba(248,113,113,0.25); color: var(--red); }

  /* KEYWORDS */
  .keywords-wrap { display: flex; flex-wrap: wrap; gap: 8px; }
  .keyword { background: var(--surface2); border: 1px solid var(--border-hover); border-radius: 100px; padding: 6px 16px; font-size: 12px; font-weight: 600; color: var(--accent2); font-family: 'Cinzel', serif; letter-spacing: 0.04em; }

  /* TONE */
  .tone-row { display: flex; gap: 24px; }
  .tone-col { flex: 1; }
  .tone-divider { width: 1px; background: var(--border); }
  .tone-label { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 10px; }
  .tone-label.use { color: var(--green); }
  .tone-label.avoid { color: var(--red); }

  /* OBJECTIONS */
  .objections-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (max-width: 600px) { .objections-grid { grid-template-columns: 1fr; } }
  .objection-item { display: flex; gap: 10px; align-items: flex-start; background: var(--surface2); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; font-size: 13px; line-height: 1.5; }
  .obj-num { width: 20px; height: 20px; background: #f8717122; border: 1px solid #f8717133; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: var(--red); flex-shrink: 0; margin-top: 1px; }

  /* AGENTS SECTION */
  .agents-section { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 32px; animation: fadeUp 0.6s 0.2s ease both; }
  .agents-header { margin-bottom: 24px; }
  .agents-title { font-family: 'Cinzel', serif; font-size: 18px; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.04em; }
  .agents-sub { font-size: 13px; color: var(--muted); }

  .researcher-btn {
    width: 100%; background: var(--accent);
    border: none; border-radius: 100px; padding: 18px 24px; color: white;
    font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700; letter-spacing: 0.12em;
    text-transform: uppercase;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px;
    transition: all 0.25s; margin-bottom: 12px;
  }
  .researcher-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 12px 40px rgba(43,162,175,0.35); background: var(--accent2); }
  .researcher-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }
  .researcher-btn.success { background: var(--green); }
  .researcher-btn.fail { background: linear-gradient(135deg, #dc2626, #f87171); }

  .researcher-msg { font-size: 13px; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; background: var(--green-glow); border: 1px solid #34d39933; color: var(--green); }
  .researcher-msg.is-error { background: #f8717122; border-color: #f8717133; color: var(--red); }

  .secondary-actions { display: flex; gap: 10px; margin-top: 16px; flex-wrap: wrap; }
  .sec-btn { flex: 1; min-width: 160px; background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 12px 16px; color: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: all 0.2s; }
  .sec-btn:hover { background: var(--accent-glow); border-color: var(--border-hover); }
  .ghost-btn { display: flex; align-items: center; justify-content: center; padding: 12px 20px; border: 1px solid var(--border); border-radius: 100px; color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-decoration: none; transition: all 0.2s; white-space: nowrap; }
  .ghost-btn:hover { border-color: var(--border-hover); color: var(--text); }

  .spinner { width: 14px; height: 14px; border: 2px solid transparent; border-top-color: white; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; }

  @media (max-width: 640px) {
    .cards-grid { grid-template-columns: 1fr; }
    .card-wide { grid-column: 1; }
  }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
