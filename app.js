(function () {
  'use strict';

  var KEY = 'tasbih.v1';
  var RING = 2 * Math.PI * 112;
  var AR = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];

  var el = {
    tap: document.getElementById('tap'),
    count: document.getElementById('count'),
    left: document.getElementById('left'),
    ring: document.getElementById('ringFg'),
    reset: document.getElementById('reset'),
    toast: document.getElementById('toast'),
    chips: Array.prototype.slice.call(document.querySelectorAll('.chip'))
  };

  var state = load();
  var armTimer = 0;
  var toastTimer = 0;
  var wakeLock = null;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { count: 0, target: 100 };
      var s = JSON.parse(raw) || {};
      var target = s.target === 400 ? 400 : 100;
      var count = typeof s.count === 'number' && isFinite(s.count) && s.count > 0 ? Math.floor(s.count) : 0;
      if (count > target) count = target;
      return { count: count, target: target };
    } catch (e) {
      return { count: 0, target: 100 };
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function ar(n) {
    return String(n).split('').map(function (d) {
      return AR[+d] !== undefined ? AR[+d] : d;
    }).join('');
  }

  function render() {
    var done = state.count >= state.target;
    el.count.textContent = ar(state.count);
    el.ring.style.strokeDashoffset = String(RING * (1 - Math.min(state.count / state.target, 1)));
    el.tap.classList.toggle('done', done);
    el.left.textContent = done ? 'تم الورد ✓' : 'باقي ' + ar(state.target - state.count);
    el.chips.forEach(function (c) {
      c.setAttribute('aria-pressed', String(+c.dataset.target === state.target));
    });
    document.title = ar(state.count) + ' — تسبيح';
  }

  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
  }

  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
    }, 1800);
  }

  function keepAwake() {
    if (!('wakeLock' in navigator) || wakeLock) return;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        wakeLock = lock;
        lock.addEventListener('release', function () { wakeLock = null; });
      }).catch(function () {});
    } catch (e) {}
  }

  function disarm() {
    clearTimeout(armTimer);
    el.reset.classList.remove('armed');
    el.reset.textContent = 'تصفير';
  }

  function tap() {
    if (state.count >= state.target) {
      buzz(8);
      toast('اضغط «تصفير» لبدء ورد جديد');
      return;
    }
    state.count += 1;
    save();
    render();
    keepAwake();
    if (state.count >= state.target) {
      buzz([30, 60, 30, 60, 140]);
      toast('تم الورد ✓');
    } else {
      buzz(10);
    }
  }

  el.tap.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    tap();
  });
  el.tap.addEventListener('keydown', function (e) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      tap();
    }
  });

  el.chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var t = +c.dataset.target;
      if (t === state.target) return;
      state.target = t;
      if (state.count > t) state.count = t;
      save();
      render();
      buzz(8);
      disarm();
    });
  });

  el.reset.addEventListener('click', function () {
    if (!el.reset.classList.contains('armed')) {
      el.reset.classList.add('armed');
      el.reset.textContent = 'متأكد؟';
      clearTimeout(armTimer);
      armTimer = setTimeout(disarm, 3000);
      buzz(8);
      return;
    }
    state.count = 0;
    save();
    render();
    disarm();
    buzz([20, 40, 20]);
    toast('تم التصفير');
  });

  document.addEventListener('visibilitychange', function () {
    save();
    if (document.visibilityState === 'visible' && state.count > 0) keepAwake();
  });
  window.addEventListener('pagehide', save);

  render();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
