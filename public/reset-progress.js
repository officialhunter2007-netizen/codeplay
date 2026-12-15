(function () {
  var status = document.getElementById('status');
  var button = document.getElementById('reset');
  var home = document.getElementById('home');

  // قائمة صريحة وضيقة: لا نحذف أي مفتاح آخر مثل مفاتيح API أو إعدادات النشر.
  var PROGRESS_KEYS = [
    'codeplay-progress-v1',
    'codeplay-welcome-seen',
    'codeplay-active-challenge'
  ];
  var PROGRESS_SESSION_KEYS = [
    'codeplay-active-challenge',
    'codeplay-map-greeted'
  ];
  var HISTORY_PREFIX = 'codeplay-coach-history-v2:';

  function isProgressKey(key) {
    if (typeof key !== 'string') return false;
    return PROGRESS_KEYS.indexOf(key) !== -1 || key.indexOf(HISTORY_PREFIX) === 0;
  }

  function clearStorage(storage, predicate) {
    if (!storage) return 0;
    var keys = [];
    for (var i = 0; i < storage.length; i += 1) {
      var key = storage.key(i);
      if (predicate(key)) keys.push(key);
    }
    keys.forEach(function (key) { storage.removeItem(key); });
    return keys.length;
  }

  async function clearApplicationData() {
    var removed = clearStorage(window.localStorage, isProgressKey)
      + clearStorage(window.sessionStorage, function (key) { return PROGRESS_SESSION_KEYS.indexOf(key) !== -1; });
    if (window.caches && caches.keys) {
      var names = await caches.keys();
      await Promise.all(names.filter(function (name) {
        return name.indexOf('codeplay-shell-') === 0;
      }).map(function (name) { return caches.delete(name); }));
    }
    return removed;
  }

  async function run() {
    button.disabled = true;
    home.classList.remove('is-visible');
    status.className = '';
    status.textContent = 'جارٍ حذف البيانات…';
    try {
      await clearApplicationData();
      status.className = 'done';
      status.textContent = 'تم حذف جميع بيانات تقدم الطلاب من هذا المتصفح.';
      home.classList.add('is-visible');
      window.setTimeout(function () { window.location.replace('/'); }, 1200);
    } catch (error) {
      status.textContent = 'تعذر إكمال الحذف. أعد تحميل الصفحة وحاول مرة أخرى.';
      button.disabled = false;
    }
  }

  button.addEventListener('click', run);
  run();
}());
