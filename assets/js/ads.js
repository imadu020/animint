/* AniMint — ad loader. Adsterra wired 4 Dec 2026 (site 6251374).
   page-top = 728x90 banner · page-bottom = 300x250 banner + Native banner
   (below content). Empty slots remove themselves — nothing shows. */
window.ADS_CONFIG = {
  slots: {
    "page-top": "<script>atOptions={'key':'2f5f93dbf04d5bc7693ac3abcacaee1f','format':'iframe','height':90,'width':728,'params':{}};</script><script data-cfasync=\"false\" src=\"https://bauval.org/22/2f5f93dbf04d5bc7693ac3abcacaee1f/invoke.js\"></script>",
    "page-bottom": "<script>atOptions={'key':'c87e44e6f079689262d6ab0dc562fe96','format':'iframe','height':250,'width':300,'params':{}};</script><script data-cfasync=\"false\" src=\"https://bauval.org/22/c87e44e6f079689262d6ab0dc562fe96/invoke.js\"></script><script async fetchpriority=\"high\" data-cfasync=\"false\" src=\"https://bauval.org/21/6a9bf9dd415a9e67208465da273e0c33/invoke.js\"></script><div id=\"container-6a9bf9dd415a9e67208465da273e0c33\"></div>"
  }
};
(function () {
  var cfg = window.ADS_CONFIG || { slots: {} };
  function fill(slot) {
    var code = cfg.slots[slot.getAttribute("data-slot")];
    if (!code) return false;
    var label = document.createElement("div");
    label.className = "ad-label";
    label.textContent = "Advertisement";
    slot.appendChild(label);
    var box = document.createElement("div");
    box.innerHTML = code;
    slot.appendChild(box);
    box.querySelectorAll("script").forEach(function (old) {
      var s = document.createElement("script");
      for (var i = 0; i < old.attributes.length; i++) {
        s.setAttribute(old.attributes[i].name, old.attributes[i].value);
      }
      s.textContent = old.textContent;
      old.replaceWith(s);
    });
    slot.classList.add("filled");
    return true;
  }
  function run() {
    document.querySelectorAll(".ad-slot[data-slot]").forEach(function (slot) {
      if (slot.getAttribute("data-slot") === "page-top" && window.innerWidth < 641) {
        slot.remove();
        return;
      }
      if (!fill(slot)) {
        setTimeout(function () { slot.remove(); }, 4500);
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else { run(); }
})();
