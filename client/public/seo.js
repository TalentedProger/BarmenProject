(() => {
  const tracker = window.ym;
  const counterId = 106880970;
  const sent = new Set();
  const allowed = () => {
    try { return window.localStorage.getItem('cocktailo_analytics_consent') !== 'denied'; }
    catch { return false; }
  };
  const send = (event, params) => {
    if (!allowed() || typeof tracker !== 'function') return;
    tracker(counterId, 'reachGoal', event, params);
  };
  const main = document.querySelector('[data-seo-article-id]');
  if (main) {
    const article_id = main.getAttribute('data-seo-article-id');
    const article_slug = main.getAttribute('data-seo-article-slug');
    const cluster = main.getAttribute('data-seo-cluster');
    const key = `${article_id}:${window.location.pathname}`;
    if (!sent.has(key)) { sent.add(key); send('article_view', {article_id,article_slug,cluster,page_type:'article'}); }
  }
  document.querySelectorAll('[data-seo-cta]').forEach(link => link.addEventListener('click', () => {
    const params = {
      article_id: link.getAttribute('data-article-id'),
      article_slug: link.getAttribute('data-article-slug'),
      cluster: link.getAttribute('data-cluster'),
      cta_type: link.getAttribute('data-cta-type'),
      cta_position: link.getAttribute('data-cta-position'),
      destination: new URL(link.href).pathname
    };
    send('article_cta_click', params);
    try { window.sessionStorage.setItem('cocktailo_seo_attribution', JSON.stringify({article_id:params.article_id,article_slug:params.article_slug,cluster:params.cluster})); } catch {}
  }));
})();
