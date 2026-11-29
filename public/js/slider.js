(function () {
  var root = document.getElementById('slider');
  if (!root) return;
  var slides = root.querySelectorAll('.slide');
  var dotsBox = root.querySelector('.dots');
  var cur = 0, timer = null, x0 = null;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  slides.forEach(function (_, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', (i + 1) + '. fotoğraf');
    b.addEventListener('click', function () { show(i); restart(); });
    dotsBox.appendChild(b);
  });

  function show(n) {
    cur = (n + slides.length) % slides.length;
    slides.forEach(function (s, i) { s.classList.toggle('active', i === cur); });
    dotsBox.querySelectorAll('button').forEach(function (d, i) { d.classList.toggle('on', i === cur); });
  }
  function start() { if (!reduce && slides.length > 1) timer = setInterval(function () { show(cur + 1); }, 5000); }
  function stop() { clearInterval(timer); }
  function restart() { stop(); start(); }

  root.querySelector('.prev').addEventListener('click', function () { show(cur - 1); restart(); });
  root.querySelector('.next').addEventListener('click', function () { show(cur + 1); restart(); });
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); restart(); }
    x0 = null;
  });

  show(0);
  start();
})();
