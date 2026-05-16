<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  type VideoResult = {
    titulo: string;
    url: string;
    red: 'Instagram' | 'TikTok';
    views: number;
    likes: number;
    comentarios: number;
    descripcion: string;
    thumbnail: string;
    engagement: number;
    keyword: string;
  };

  let videos = $state<VideoResult[]>([]);
  let keywords = $state<string[]>([]);
  let igCount = $state(0);
  let ttCount = $state(0);

  onMount(() => {
    const stored = localStorage.getItem('researcher_results');
    if (!stored) { goto('/icp-result'); return; }
    try {
      const data = JSON.parse(stored);
      videos = data.videos ?? [];
      keywords = data.keywords ?? [];
      igCount = data.igCount ?? 0;
      ttCount = data.ttCount ?? 0;
    } catch {
      goto('/icp-result');
    }
  });

  function formatNum(n: number): string {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
    return String(n);
  }

  const PLATFORM_COLORS = {
    Instagram: { bg: '#e1306c22', border: '#e1306c44', text: '#e1306c', icon: '📸' },
    TikTok:    { bg: '#69c9d022', border: '#69c9d044', text: '#69c9d0', icon: '🎵' },
  };

  let igVideos = $derived(videos.filter(v => v.red === 'Instagram'));
  let ttVideos = $derived(videos.filter(v => v.red === 'TikTok'));
  let totalEngagement = $derived(videos.reduce((s, v) => s + v.engagement, 0));

  let analyzerState = $state<'idle' | 'loading' | 'error'>('idle');
  let analyzerMsg = $state('');
  let analyzerElapsed = $state(0);
  let analyzerTimer: ReturnType<typeof setInterval> | null = null;

  let activeTab = $state<'instagram' | 'tiktok'>('tiktok');

  async function activateAnalyzer() {
    if (analyzerState === 'loading' || !videos.length) return;
    analyzerState = 'loading';
    analyzerMsg = '';
    analyzerElapsed = 0;
    analyzerTimer = setInterval(() => { analyzerElapsed += 1; }, 1000);

    try {
      const icp = JSON.parse(localStorage.getItem('icp_data') ?? '{}');
      const negocio_texto = localStorage.getItem('negocio_texto') ?? '';
      const res = await fetch('/api/agents/analyzer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videos, icp, negocio_texto }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `Error ${res.status}`);
      clearInterval(analyzerTimer!);
      localStorage.setItem('analyzer_results', JSON.stringify(data));
      window.location.href = '/analyzer-results';
    } catch (e) {
      clearInterval(analyzerTimer!);
      analyzerState = 'error';
      analyzerMsg = e instanceof Error ? e.message : 'Error al analizar.';
    }
  }
</script>

<svelte:head>
  <title>Researcher Results — Máquina de Contenido</title>
</svelte:head>

<div class="container">

  <!-- HEADER -->
  <div class="page-header">
    <div class="header-top">
      <a href="/icp-result" class="back-link">← Volver al ICP</a>
      <div class="badge-researcher"><span class="badge-dot"></span>Agente Researcher</div>
    </div>
    <h1>Videos virales<br><span>del nicho</span></h1>
    <p class="subtitle">
      Top {videos.length} videos más virales encontrados para
      {#each keywords as kw, i}<span class="kw-tag">{kw}</span>{#if i < keywords.length - 1}{' '}{/if}{/each}
    </p>
  </div>

  <!-- STATS BAR -->
  {#if videos.length > 0}
    <div class="stats-bar">
      <div class="stat">
        <span class="stat-num">{videos.length}</span>
        <span class="stat-label">Videos encontrados</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat">
        <span class="stat-num">{igCount}</span>
        <span class="stat-label">Instagram</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat">
        <span class="stat-num">{ttCount}</span>
        <span class="stat-label">TikTok</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat">
        <span class="stat-num">{formatNum(totalEngagement)}</span>
        <span class="stat-label">Engagement total</span>
      </div>
    </div>
  {/if}

  <!-- ANALYZER CTA -->
  {#if videos.length > 0}
    <div class="analyzer-cta">
      <button
        class="analyzer-btn"
        class:loading={analyzerState === 'loading'}
        class:fail={analyzerState === 'error'}
        onclick={activateAnalyzer}
        disabled={analyzerState === 'loading'}
      >
        {#if analyzerState === 'loading'}
          <span class="spinner"></span>
          <span>Analizando patrones virales... ({analyzerElapsed}s)</span>
        {:else}
          <span>🧠 Analizar videos y generar ideas</span>
        {/if}
      </button>
      {#if analyzerMsg}
        <div class="analyzer-error">{analyzerMsg}</div>
      {/if}
    </div>
  {/if}

  <!-- TABS -->
  {#if videos.length > 0}
    <div class="tabs-bar">
      {#if igVideos.length > 0}
        <button
          class="tab-btn"
          class:active={activeTab === 'instagram'}
          onclick={() => activeTab = 'instagram'}
        >
          📸 Instagram <span class="tab-count">{igVideos.length}</span>
        </button>
      {:else}
        <div class="tab-unavailable">📸 Instagram <span class="tab-unavail-label">no disponible</span></div>
      {/if}
      <button
        class="tab-btn"
        class:active={activeTab === 'tiktok'}
        onclick={() => activeTab = 'tiktok'}
      >
        🎵 TikTok <span class="tab-count">{ttVideos.length}</span>
      </button>
    </div>

    <div class="videos-grid">
      {#each (activeTab === 'instagram' ? igVideos : ttVideos) as video, i}
        {@const colors = PLATFORM_COLORS[video.red]}
        <div class="video-card" style="animation-delay: {i * 60}ms">
          <div class="thumbnail">
            {#if video.thumbnail}
              <img src={video.thumbnail} alt={video.titulo} loading="lazy" onerror={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            {/if}
            <div class="thumb-overlay">
              <span class="rank-badge">#{i + 1}</span>
              <div class="platform-badge" style="background:{colors.bg};border-color:{colors.border};color:{colors.text}">
                {colors.icon} {video.red}
              </div>
            </div>
          </div>
          <div class="card-body">
            <div class="video-title">{video.titulo}</div>
            {#if video.descripcion && video.descripcion !== video.titulo}
              <div class="video-desc">{video.descripcion.slice(0, 160)}{video.descripcion.length > 160 ? '...' : ''}</div>
            {/if}
            <div class="video-stats">
              <div class="stat-pill"><span class="stat-icon">👁</span><span>{formatNum(video.views)}</span></div>
              <div class="stat-pill"><span class="stat-icon">❤️</span><span>{formatNum(video.likes)}</span></div>
              <div class="stat-pill"><span class="stat-icon">💬</span><span>{formatNum(video.comentarios)}</span></div>
            </div>
            <div class="card-footer">
              <span class="kw-chip">🔑 {video.keyword}</span>
              {#if video.url}
                <a href={video.url} target="_blank" rel="noopener noreferrer" class="view-btn">
                  {activeTab === 'instagram' ? 'Ver post →' : 'Ver video →'}
                </a>
              {/if}
            </div>
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <!-- EMPTY STATE -->
  {#if videos.length === 0}
    <div class="empty-state">
      <div class="empty-icon">🔍</div>
      <div class="empty-title">Sin resultados</div>
      <div class="empty-sub">No se encontraron videos. Vuelve e intenta con otras keywords.</div>
      <a href="/icp-result" class="back-btn">← Volver al ICP</a>
    </div>
  {/if}

  <!-- FOOTER ACTIONS -->
  {#if videos.length > 0}
    <div class="footer-actions">
      <a href="/icp-result" class="ghost-btn">← Volver al ICP</a>
      <button class="sec-btn" onclick={() => {
        navigator.clipboard.writeText(JSON.stringify(videos, null, 2));
        const t = document.createElement('div');
        t.style.cssText = 'position:fixed;bottom:32px;left:50%;transform:translateX(-50%);background:#18181f;border:1px solid #ffffff22;color:#f0f0f8;padding:12px 20px;border-radius:10px;font-size:13px;z-index:9999;white-space:nowrap;';
        t.textContent = 'JSON copiado ✓';
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 3000);
      }}>📋 Copiar resultados como JSON</button>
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

  .container { position: relative; z-index: 1; max-width: 1100px; margin: 0 auto; padding: 48px 24px 100px; }

  /* HEADER */
  .page-header { margin-bottom: 36px; animation: fadeUp 0.5s ease both; }
  .header-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
  .back-link { font-size: 13px; color: var(--muted); text-decoration: none; transition: color 0.2s; }
  .back-link:hover { color: var(--text); }
  .badge-researcher { display: inline-flex; align-items: center; gap: 6px; background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.3); border-radius: 100px; padding: 4px 14px; font-size: 11px; font-weight: 600; letter-spacing: 0.12em; color: var(--accent2); text-transform: uppercase; }
  .badge-dot { width: 6px; height: 6px; background: var(--accent2); border-radius: 50%; animation: pulse 2s ease infinite; }
  h1 { font-family: 'Cinzel', serif; font-size: clamp(26px, 4vw, 40px); font-weight: 700; line-height: 1.15; letter-spacing: 0.02em; margin-bottom: 12px; }
  h1 span { background: linear-gradient(135deg, var(--accent2), var(--accent)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
  .subtitle { font-size: 14px; color: var(--muted); line-height: 1.7; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .kw-tag { background: var(--accent-glow); border: 1px solid rgba(43,162,175,0.25); border-radius: 100px; padding: 2px 10px; font-size: 12px; color: var(--accent2); font-weight: 600; }

  /* STATS BAR */
  .stats-bar { display: flex; align-items: center; gap: 0; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px 24px; margin-bottom: 32px; animation: fadeUp 0.5s 0.05s ease both; }
  .stat { display: flex; flex-direction: column; align-items: center; flex: 1; }
  .stat-num { font-family: 'Cinzel', serif; font-size: 22px; font-weight: 700; color: var(--text); }
  .stat-label { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .stat-divider { width: 1px; height: 36px; background: var(--border); }

  /* ANALYZER CTA */
  .analyzer-cta { margin-bottom: 32px; animation: fadeUp 0.5s 0.1s ease both; }
  .analyzer-btn {
    width: 100%; background: var(--accent);
    border: none; border-radius: 100px; padding: 18px 28px; color: white;
    font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700; letter-spacing: 0.12em;
    text-transform: uppercase;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px;
    transition: all 0.25s;
  }
  .analyzer-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 12px 40px rgba(43,162,175,0.35); background: var(--accent2); }
  .analyzer-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }
  .analyzer-btn.fail { background: linear-gradient(135deg, #dc2626, #f87171); }
  .analyzer-error { font-size: 13px; color: var(--red); margin-top: 10px; padding: 10px 14px; background: rgba(248,113,113,0.12); border: 1px solid rgba(248,113,113,0.25); border-radius: 100px; }
  .spinner { width: 14px; height: 14px; border: 2px solid transparent; border-top-color: white; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; flex-shrink: 0; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* VIDEOS GRID */
  .videos-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; margin-bottom: 0; }

  .video-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; animation: fadeUp 0.5s ease both; transition: border-color 0.2s, transform 0.2s; }
  .video-card:hover { border-color: var(--border-hover); transform: translateY(-2px); }

  /* THUMBNAIL */
  .thumbnail { position: relative; height: 180px; background: var(--surface2); overflow: hidden; }
  .thumbnail img { width: 100%; height: 100%; object-fit: cover; }
  .thumb-overlay { position: absolute; inset: 0; display: flex; align-items: flex-start; justify-content: space-between; padding: 12px; background: linear-gradient(to bottom, rgba(0,0,0,0.4), transparent); }
  .rank-badge { background: rgba(0,0,0,0.7); border: 1px solid rgba(255,255,255,0.2); border-radius: 100px; padding: 3px 10px; font-family: 'Cinzel', serif; font-size: 11px; font-weight: 700; color: white; }
  .platform-badge { border: 1px solid; border-radius: 100px; padding: 3px 10px; font-size: 11px; font-weight: 600; }

  /* CARD BODY */
  .card-body { padding: 16px; }
  .video-title { font-family: 'Cinzel', serif; font-size: 12px; font-weight: 600; line-height: 1.4; margin-bottom: 8px; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .video-desc { font-size: 12px; color: var(--muted); line-height: 1.5; margin-bottom: 12px; }

  /* STATS */
  .video-stats { display: flex; gap: 8px; margin-bottom: 12px; }
  .stat-pill { display: flex; align-items: center; gap: 4px; background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 4px 10px; font-size: 12px; font-weight: 500; }
  .stat-icon { font-size: 11px; }

  /* FOOTER */
  .card-footer { display: flex; align-items: center; justify-content: space-between; }
  .kw-chip { font-size: 10px; color: var(--muted2); background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 3px 10px; }
  .view-btn { font-size: 12px; font-weight: 600; color: var(--accent2); text-decoration: none; transition: color 0.2s; }
  .view-btn:hover { color: white; }

  /* EMPTY STATE */
  .empty-state { text-align: center; padding: 80px 24px; }
  .empty-icon { font-size: 48px; margin-bottom: 16px; }
  .empty-title { font-family: 'Cinzel', serif; font-size: 20px; font-weight: 700; margin-bottom: 8px; letter-spacing: 0.04em; }
  .empty-sub { font-size: 14px; color: var(--muted); margin-bottom: 24px; }
  .back-btn { display: inline-flex; align-items: center; gap: 8px; background: var(--accent); color: white; text-decoration: none; border-radius: 100px; padding: 12px 24px; font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }

  /* FOOTER ACTIONS */
  .footer-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  .ghost-btn { display: flex; align-items: center; padding: 12px 20px; border: 1px solid var(--border); border-radius: 100px; color: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-decoration: none; transition: all 0.2s; white-space: nowrap; }
  .ghost-btn:hover { border-color: var(--border-hover); color: var(--text); }
  .sec-btn { background: var(--surface2); border: 1px solid var(--border); border-radius: 100px; padding: 12px 20px; color: var(--text); font-family: var(--font-body); font-size: 12px; font-weight: 600; letter-spacing: 0.06em; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.2s; }
  .sec-btn:hover { background: var(--accent-glow); border-color: var(--border-hover); }

  @media (max-width: 640px) {
    .stats-bar { flex-wrap: wrap; gap: 16px; }
    .stat-divider { display: none; }
    .videos-grid { grid-template-columns: 1fr; }
  }

  /* TABS */
  .tabs-bar {
    display: flex;
    gap: 8px;
    margin-bottom: 24px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 6px;
  }

  .tab-btn {
    flex: 1;
    background: transparent;
    border: none;
    border-radius: 8px;
    padding: 10px 16px;
    color: var(--muted);
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.2s;
  }

  .tab-btn:hover { color: var(--text); background: var(--surface2); }

  .tab-btn.active {
    background: var(--surface2);
    color: var(--text);
    border: 1px solid var(--border-hover);
  }

  .tab-count {
    background: var(--accent-glow);
    color: var(--accent2);
    border-radius: 100px;
    padding: 1px 8px;
    font-size: 11px;
  }

  .tab-unavailable {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 16px;
    color: var(--muted2);
    font-size: 13px;
    font-weight: 600;
    border-radius: 8px;
    border: 1px dashed var(--border);
    cursor: default;
    opacity: 0.6;
  }
  .tab-unavail-label {
    background: #ffffff0a;
    border-radius: 100px;
    padding: 1px 8px;
    font-size: 11px;
    color: var(--muted2);
  }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
</style>
