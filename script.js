(function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function digit() {
    return Math.random() > 0.5 ? "1" : "0";
  }

  /*
    Draws streams of 0 and 1 on a canvas.
      dir     "right" = digits move left to right, "down" = digits fall
      size    font size in pixels
      density how many streams (higher = more digits)
      speed   movement speed
      color   digit color
      head    color of the first digit, or null
      alpha   opacity (0 to 1)
      bg      solid background color, or null for transparent
  */
  function createStream(canvas, o) {
    var ctx = canvas.getContext("2d");
    var w = 0, h = 0, items = [], raf = null;
    var gap = o.size * 0.75;

    function makeItem(initial) {
      var len = 6 + Math.floor(Math.random() * 10);
      var chars = [];
      for (var i = 0; i < len; i++) chars.push(digit());
      var speed = o.speed * (0.6 + Math.random() * 0.8);
      if (o.dir === "right") {
        return {
          len: len, chars: chars, v: speed,
          x: initial ? Math.random() * w : -Math.random() * 200,
          y: (Math.floor(Math.random() * (h / o.size)) + 1) * o.size
        };
      }
      return {
        len: len, chars: chars, v: speed,
        x: Math.floor(Math.random() * (w / o.size)) * o.size,
        y: initial ? Math.random() * h : -Math.random() * 200
      };
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var lines = o.dir === "right" ? h / o.size : w / o.size;
      var count = Math.max(4, Math.round(lines * o.density));
      items = [];
      for (var i = 0; i < count; i++) items.push(makeItem(true));
    }

    function draw() {
      if (o.bg) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = o.bg;
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
      ctx.font = o.size + 'px "Courier New", monospace';
      ctx.textBaseline = "alphabetic";

      for (var n = 0; n < items.length; n++) {
        var it = items[n];
        for (var i = 0; i < it.len; i++) {
          var px = o.dir === "right" ? it.x - i * gap : it.x;
          var py = o.dir === "right" ? it.y : it.y - i * o.size;
          if (px < -o.size || px > w + o.size || py < -o.size || py > h + o.size) continue;
          ctx.globalAlpha = o.alpha * (1 - i / it.len);
          ctx.fillStyle = i === 0 && o.head ? o.head : o.color;
          ctx.fillText(it.chars[i], px, py);
        }
      }
      ctx.globalAlpha = 1;
    }

    function update() {
      for (var n = 0; n < items.length; n++) {
        var it = items[n];
        if (o.dir === "right") it.x += it.v; else it.y += it.v;
        if (Math.random() < 0.06) it.chars[Math.floor(Math.random() * it.len)] = digit();
        var gone = o.dir === "right"
          ? it.x - it.len * gap > w
          : it.y - it.len * o.size > h;
        if (gone) items[n] = makeItem(false);
      }
    }

    function loop() {
      update();
      draw();
      raf = requestAnimationFrame(loop);
    }

    return {
      start: function () {
        resize();
        draw();
        if (reduceMotion || raf) return;
        raf = requestAnimationFrame(loop);
      },
      stop: function () {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
      },
      resize: resize
    };
  }

  var isHome = document.body.classList.contains("home");

  // 1) Binary moving across the whole page (left to right)
  var bgCanvas = document.createElement("canvas");
  bgCanvas.className = "bg-binary";
  bgCanvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(bgCanvas, document.body.firstChild);

  var pageBinary = createStream(bgCanvas, isHome
    ? { dir: "down", size: 18, density: 0.9, speed: 2.5, color: "#2fe0c4", head: "#e6fffa", alpha: 0.5, bg: null }
    : { dir: "down", size: 16, density: 0.9, speed: 2.5, color: "#0e8c8c", head: null, alpha: 0.2, bg: null }
  );
  pageBinary.start();

  // 2) Binary inside the small computer screen (home page only)
  var screenCanvas = document.getElementById("heroRain");
  var screenBinary = null;
  if (screenCanvas) {
    screenBinary = createStream(screenCanvas, {
      dir: "right", size: 14, density: 0.9, speed: 2.5,
      color: "#2fe0c4", head: "#e6fffa", alpha: 0.5, bg: "#02130f"
    });
    screenBinary.start();
  }

  window.addEventListener("resize", function () {
    pageBinary.resize();
    if (screenBinary) screenBinary.resize();
  });

  // 3) Page change screen: binary + loading bar, then open the page
  var boot = null, bootStream = null, busy = false;

  function buildBoot() {
    boot = document.createElement("div");
    boot.className = "boot";
    boot.setAttribute("aria-hidden", "true");
    boot.innerHTML =
      '<canvas></canvas>' +
      '<div class="boot-text"><span class="boot-label"></span><span class="bar"><i></i></span></div>';
    document.body.appendChild(boot);
    bootStream = createStream(boot.querySelector("canvas"), {
      dir: "down", size: 20, density: 0.9, speed: 5,
      color: "#2fe0c4", head: "#e6fffa", alpha: 1, bg: "#020d0b"
    });
  }

  document.querySelectorAll("a.go").forEach(function (link) {
    link.addEventListener("click", function (e) {
      // Let ctrl/cmd/shift clicks open normally (new tab, etc.)
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var href = link.getAttribute("href");

      // Already on this page: do nothing
      if (link.getAttribute("aria-current") === "page") { e.preventDefault(); return; }

      if (reduceMotion) return; // normal link, no animation
      e.preventDefault();
      if (busy) return;
      busy = true;

      if (!boot) buildBoot();
      var label = link.textContent.trim();
      boot.querySelector(".boot-label").textContent =
        label === "Home" ? "Going home…" : "Opening " + label + "…";
      boot.classList.remove("on");
      void boot.offsetWidth; // restart the loading bar
      boot.classList.add("on");
      bootStream.start();

      setTimeout(function () { window.location.href = href; }, 1050);
    });
  });

  // If the visitor presses the browser Back button, hide the loading screen
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && boot) {
      boot.classList.remove("on");
      bootStream.stop();
      busy = false;
    }
  });
})();