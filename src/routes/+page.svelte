<script lang="ts">
  import { onMount } from 'svelte';

  onMount(async () => {
    try {
      const res = await fetch('/api/process-icp', { method: 'POST' });
      if (!res.ok) {
        const body = await res.text();
        console.error('process-icp error:', body);
        return;
      }
      const data = await res.json();
      localStorage.setItem('icp_data', JSON.stringify(data.icp));
      localStorage.setItem('negocio_texto', data.negocio_texto ?? '');
    } catch (e) {
      console.error('process-icp fetch failed:', e);
    }
    window.location.href = '/icp-result';
  });
</script>
