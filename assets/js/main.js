/* YAMS — site behaviour. No dependencies. Every effect degrades to plain, visible content. */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var body = doc.body;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ---------- page load ---------- */
  function loaded() { body.classList.add("is-loaded"); }
  if (doc.readyState === "complete" || doc.readyState === "interactive") { requestAnimationFrame(loaded); }
  else { doc.addEventListener("DOMContentLoaded", function () { requestAnimationFrame(loaded); }); }
  setTimeout(loaded, 1200); // never leave the title hidden

  /* ---------- reveal on scroll ---------- */
  var revealEls = $$("[data-reveal], .vtl__item");
  function show(el) { el.classList.add("is-in"); }
  if (!("IntersectionObserver" in window) || reduce) {
    revealEls.forEach(show);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.01 });
    revealEls.forEach(function (el) { io.observe(el); });
    // Failsafe: anything already at or above the fold must be visible, whatever the observer did.
    var sweep = function () {
      var vh = window.innerHeight || root.clientHeight;
      revealEls.forEach(function (el) {
        if (el.classList.contains("is-in")) return;
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.96) show(el);
      });
    };
    window.addEventListener("load", function () { setTimeout(sweep, 300); });
    setTimeout(sweep, 2500);
    window.addEventListener("scroll", throttle(sweep, 400), { passive: true });
    window.addEventListener("resize", throttle(sweep, 400));
  }

  function throttle(fn, wait) {
    var t = 0, timer = null;
    return function () {
      var now = Date.now();
      if (now - t >= wait) { t = now; fn(); }
      else { clearTimeout(timer); timer = setTimeout(function () { t = Date.now(); fn(); }, wait - (now - t)); }
    };
  }

  /* ---------- counters ---------- */
  var counters = $$("[data-count]");
  function runCount(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var dec = (el.getAttribute("data-count").split(".")[1] || "").length;
    var pad = parseInt(el.getAttribute("data-pad") || "0", 10);
    var fmt = function (v) {
      var s = v.toFixed(dec);
      while (s.split(".")[0].length < pad) s = "0" + s;
      return s;
    };
    if (reduce) { el.textContent = fmt(target); return; }
    var dur = 1700, start = null;
    function step(ts) {
      if (start === null) start = ts;
      var p = clamp((ts - start) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(target * eased);
      if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(target);
    }
    requestAnimationFrame(step);
  }
  if (counters.length) {
    if ("IntersectionObserver" in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); } });
      }, { threshold: 0.4 });
      counters.forEach(function (c) { cio.observe(c); });
    } else { counters.forEach(runCount); }
  }

  /* ---------- word-by-word statement ---------- */
  var scrubs = $$("[data-scrub]");
  scrubs.forEach(function (el) {
    if (reduce) return;
    var walk = function (node, out) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { out.appendChild(doc.createTextNode(" ")); return; }
            var s = doc.createElement("span"); s.className = "w"; s.textContent = part; out.appendChild(s);
          });
        } else if (n.nodeType === 1) {
          var clone = n.cloneNode(false); walk(n, clone); out.appendChild(clone);
        }
      });
    };
    var frag = doc.createDocumentFragment();
    walk(el, frag);
    el.textContent = "";
    el.appendChild(frag);
    el._words = $$(".w", el);
  });

  /* ---------- header ---------- */
  var header = $(".site-header");
  var progress = $(".progress");
  var lastY = window.pageYOffset;
  var toggle = $(".menu-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = body.classList.toggle("menu-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      var label = $("b", toggle); if (label) label.textContent = open ? "Close" : "Menu";
      if (open && header) header.classList.remove("is-hidden");
    });
    $$(".mobile-menu a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("menu-open"); toggle.setAttribute("aria-expanded", "false"); var l = $("b", toggle); if (l) l.textContent = "Menu"; });
    });
  }

  /* ---------- scroll-linked pieces ---------- */
  var heroMedia = $(".hero__media");
  var htl = $(".htl");
  var htlTrack = htl && $(".htl__track", htl);
  var htlViewport = htl && $(".htl__viewport", htl);
  var htlBar = htl && $(".htl__bar", htl);
  var pinMq = window.matchMedia("(min-width: 1000px)");
  var htlDist = 0;

  function measure() {
    if (!htl) return;
    if (pinMq.matches && !reduce) {
      htlDist = Math.max(0, htlTrack.scrollWidth - window.innerWidth + parseFloat(getComputedStyle(htlViewport).paddingLeft) * 2);
      htl.style.setProperty("--htl-dist", htlDist + "px");
    } else {
      htlDist = 0;
      htlTrack.style.transform = "";
    }
  }

  function onScroll() {
    var y = window.pageYOffset;
    var vh = window.innerHeight;

    if (header) {
      header.classList.toggle("is-solid", y > 30);
      if (!body.classList.contains("menu-open")) {
        if (y > 500 && y > lastY + 4) header.classList.add("is-hidden");
        else if (y < lastY - 4 || y <= 500) header.classList.remove("is-hidden");
      }
    }
    lastY = y;

    if (progress) {
      var max = root.scrollHeight - vh;
      progress.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
    }

    if (heroMedia && !reduce) {
      var r = heroMedia.getBoundingClientRect();
      var p = clamp((vh - r.top) / (vh * 0.85), 0, 1);
      heroMedia.style.setProperty("--p", p.toFixed(4));
    } else if (heroMedia) { heroMedia.style.setProperty("--p", "1"); }

    scrubs.forEach(function (el) {
      if (!el._words) return;
      var rect = el.getBoundingClientRect();
      var prog = clamp((vh * 0.86 - rect.top) / (rect.height + vh * 0.42), 0, 1);
      var n = Math.round(prog * el._words.length);
      for (var i = 0; i < el._words.length; i++) el._words[i].classList.toggle("on", i < n);
    });

    if (htl && htlDist > 0) {
      var hr = htl.getBoundingClientRect();
      var hp = clamp(-hr.top / htlDist, 0, 1);
      htlTrack.style.transform = "translate3d(" + (-hp * htlDist) + "px,0,0)";
      if (htlBar) htlBar.style.setProperty("--tp", hp.toFixed(4));
    }
  }

  var ticking = false;
  function requestTick() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; onScroll(); }); } }
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", function () { measure(); requestTick(); });
  window.addEventListener("load", function () { measure(); onScroll(); });
  if (htlViewport) {
    htlViewport.addEventListener("scroll", function () {
      if (htlDist > 0 || !htlBar) return;
      var m = htlViewport.scrollWidth - htlViewport.clientWidth;
      htlBar.style.setProperty("--tp", (m > 0 ? clamp(htlViewport.scrollLeft / m, 0, 1) : 0).toFixed(4));
    }, { passive: true });
  }
  measure(); onScroll();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); onScroll(); });

  /* ---------- quiet autoplay for looping clips ---------- */
  var loops = $$("video[data-loop]");
  if (loops.length && "IntersectionObserver" in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.15 });
    loops.forEach(function (v) { v.muted = true; v.playsInline = true; if (!reduce) vio.observe(v); });
  }

  /* ---------- lightbox (documents + films) ---------- */
  var lb, lbStage, lbCap, lastFocus;
  function buildLightbox() {
    lb = doc.createElement("div");
    lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Media viewer");
    lb.innerHTML = '<button class="lightbox__close" type="button" aria-label="Close"></button><div class="lightbox__inner"><div class="lightbox__stage"></div><p class="lightbox__cap"></p></div>';
    body.appendChild(lb);
    lbStage = $(".lightbox__stage", lb); lbCap = $(".lightbox__cap", lb);
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lightbox__close") || e.target.classList.contains("lightbox__inner")) closeLightbox(); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && lb.classList.contains("is-open")) closeLightbox(); });
  }
  function openLightbox(type, src, caption, poster) {
    if (!lb) buildLightbox();
    lastFocus = doc.activeElement;
    lbStage.innerHTML = "";
    lbStage.classList.toggle("is-image", type === "image");
    if (type === "video") {
      var v = doc.createElement("video");
      v.src = src; v.controls = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline", "");
      if (poster) v.poster = poster;
      lbStage.appendChild(v);
    } else {
      var im = doc.createElement("img"); im.src = src; im.alt = caption || ""; lbStage.appendChild(im);
    }
    lbCap.textContent = caption || "";
    lb.classList.add("is-open");
    body.style.overflow = "hidden";
    $(".lightbox__close", lb).focus();
  }
  function closeLightbox() {
    lb.classList.remove("is-open");
    body.style.overflow = "";
    var v = $("video", lbStage); if (v) { v.pause(); v.removeAttribute("src"); v.load(); }
    setTimeout(function () { if (!lb.classList.contains("is-open")) lbStage.innerHTML = ""; }, 450);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  doc.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-lightbox]") : null;
    if (!t) return;
    e.preventDefault();
    openLightbox(t.getAttribute("data-lightbox"), t.getAttribute("data-src") || t.getAttribute("href"), t.getAttribute("data-caption") || "", t.getAttribute("data-poster") || "");
  });

  /* ---------- magnetic primary buttons (fine pointers only) ---------- */
  if (!reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$("[data-magnetic]").forEach(function (el) {
      el.addEventListener("mousemove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.22;
        var y = (e.clientY - r.top - r.height / 2) * 0.3;
        el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      });
      el.addEventListener("mouseleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------- contact form → opens the visitor's own mail app ---------- */
  var form = $("[data-mailto-form]");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var get = function (n) { var f = form.elements[n]; return f ? String(f.value || "").trim() : ""; };
      var to = form.getAttribute("data-mailto-form");
      var subject = "[YAMS] " + (get("topic") || "Enquiry") + " — " + (get("organisation") || get("name"));
      var lines = [
        "Name: " + get("name"),
        "Organisation: " + get("organisation"),
        "Country: " + get("country"),
        "Email: " + get("email"),
        "Phone: " + get("phone"),
        "Enquiry type: " + get("topic"),
        "",
        get("message")
      ];
      window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\n"));
      var note = $("[data-form-note]", form);
      if (note) note.textContent = "Your mail app has opened with the message ready to send.";
    });
  }

  /* ---------- year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
