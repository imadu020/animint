/* AniMint - ad loader (Adsterra, existing Native key only).
   Imad ads order 20 Dec 2026: exactly ONE Native banner per page,
   near the main content/tool. Leaderboard, 300x250 and the footer
   Sponsored smartlink were removed. No popunder, no social bar,
   no sticky. Empty slot renders nothing; label shows only on fill. */
window.ADS_CONFIG = {
  slots: {
    "native": "<script async fetchpriority=\"high\" data-cfasync=\"false\" src=\"https://bauval.org/21/6a9bf9dd415a9e67208465da273e0c33/invoke.js\"></script><div id=\"container-6a9bf9dd415a9e67208465da273e0c33\"></div>"
  }
};

/* Loader (16 Dec fix, same as ImageTools): fills any .ad-slot whose
   data-slot has a code.
   - Slots load ONE AT A TIME. The banner units share the global
     `atOptions`; injecting them together let the last unit's config
     overwrite the others before their scripts ran, so at most one
     banner format could show. Sequential loading keeps each config
     with its script.
   - The "Advertisement" label appears only when an ad actually fills
     (.filled class; CSS hides the label until then).
   - A slot whose ad never fills removes itself after 20s (the old
     loader left labelled empty boxes, or deleted slow ads at 4.5s).
   - A slot hidden by CSS at this width (728px leaderboard on phones)
     is not loaded at all - no invisible impressions. */
(function () {
  var cfg = window.ADS_CONFIG;
  if (!cfg || !cfg.slots) return;
  function run() {
    var queue = Array.prototype.slice.call(document.querySelectorAll(".ad-slot"));
    function filled(el) {
      var ok = false;
      el.querySelectorAll("iframe").forEach(function (f) {
        if (f.offsetHeight > 0) ok = true;
      });
      if (!ok) {
        el.querySelectorAll("[id^='container-']").forEach(function (c) {
          if (c.childElementCount > 0 && c.offsetHeight > 0) ok = true;
        });
      }
      return ok;
    }
    function watch(el) {
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (filled(el)) {
          el.classList.add("filled");
          clearInterval(t);
        } else if (tries >= 40) { /* 20s */
          clearInterval(t);
          el.remove();
        }
      }, 500);
    }
    function loadNext() {
      var el = queue.shift();
      if (!el) return;
      var code = cfg.slots[el.getAttribute("data-slot")];
      if (!code || getComputedStyle(el).display === "none") {
        if (!code) el.remove();
        loadNext();
        return;
      }
      var label = document.createElement("div");
      label.className = "ad-label";
      label.textContent = "Advertisement";
      var body = document.createElement("div");
      body.className = "ad-body";
      body.innerHTML = code;
      el.appendChild(label);
      el.appendChild(body);
      watch(el);
      // Re-run scripts in order; wait for each external script to execute
      // before touching the next slot, so `atOptions` is never clobbered.
      var scripts = Array.prototype.slice.call(body.querySelectorAll("script"));
      (function runScript() {
        var old = scripts.shift();
        if (!old) { loadNext(); return; }
        var s = document.createElement("script");
        for (var i = 0; i < old.attributes.length; i++) {
          s.setAttribute(old.attributes[i].name, old.attributes[i].value);
        }
        if (old.textContent) s.textContent = old.textContent;
        var advanced = false;
        function advance() { if (!advanced) { advanced = true; runScript(); } }
        if (s.src) {
          s.onload = advance;
          s.onerror = advance;
          setTimeout(advance, 4000); /* never stall the queue */
        }
        old.replaceWith(s);
        if (!s.src) advance();
      })();
    }
    loadNext();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else { run(); }
})();
