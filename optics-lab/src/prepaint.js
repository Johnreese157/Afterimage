/* Shared first-frame appearance; no writes, no consent inferred from old use. */
(() => {
  let theme='black';
  try {
    const store=globalThis.AfterimageNative?.preferences||localStorage;
    const saved=store.getItem('le9000-color-study');
    if(['warm','graphite','black'].includes(saved))theme=saved;
    else if(!globalThis.AfterimageNative&&document.documentElement.hasAttribute('data-optical-lab')){
      const legacy=JSON.parse(store.getItem('afterimage.optics.preferences.v1'));
      if(['warm','graphite','black'].includes(legacy?.theme))theme=legacy.theme;
    }
  } catch { /* A denied store retains the existing black palette. */ }
  document.documentElement.dataset.theme=theme;
})();
