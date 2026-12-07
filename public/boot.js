(() => {
  let failed = false;
  const showFailure = (message) => {
    if (failed || document.documentElement.dataset.appReady === 'true') return;
    failed = true;
    const root = document.getElementById('root');
    if (!root) return;
    root.innerHTML = '<div class="boot-splash"><span class="boot-logo">CodePlay.</span><p></p><button type="button">إعادة التحميل</button><small>إذا تكرر الأمر، حدّث الصفحة دون استخدام نسخة مخبأة.</small></div>';
    root.querySelector('p').textContent = message;
    root.querySelector('button').addEventListener('click', () => {
      const url = new URL(window.location.href);
      url.searchParams.set('reload', Date.now().toString());
      window.location.replace(url.toString());
    });
  };

  window.addEventListener('error', (event) => {
    const target = event.target;
    if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
      showFailure('تعذّر تحميل جزء من التطبيق. قد تكون نسخة قديمة محفوظة في المتصفح.');
    }
  }, true);

  window.setTimeout(() => {
    showFailure('أخذ التطبيق وقتاً أطول من المتوقع في التحميل.');
  }, 12000);
})();
