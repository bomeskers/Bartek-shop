// Cursor's browser stamps data-cursor-ref on nodes before React hydrates.
// Next.js 16 then reports that injected attribute as a hydration mismatch.
const SCRIPT = `(function(){
  if (typeof MutationObserver === "undefined") return;
  var attr = "data-cursor-ref";
  var strip = function(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.hasAttribute(attr)) root.removeAttribute(attr);
    root.querySelectorAll("[" + attr + "]").forEach(function(element) {
      element.removeAttribute(attr);
    });
  };
  strip(document.documentElement);
  var observer = new MutationObserver(function(mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var mutation = mutations[i];
      if (mutation.type === "attributes" && mutation.attributeName === attr && mutation.target instanceof Element) {
        mutation.target.removeAttribute(attr);
      } else if (mutation.type === "childList") {
        mutation.addedNodes.forEach(strip);
      }
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    childList: true,
    subtree: true,
    attributeFilter: [attr]
  });
  var stop = function() { observer.disconnect(); };
  var scheduleStop = function() { setTimeout(stop, 1500); };
  if (document.readyState === "complete") {
    scheduleStop();
  } else {
    window.addEventListener("load", scheduleStop);
  }
})();`

const CursorHydrationFix = () => {
  if (process.env.NODE_ENV !== "development") {
    return null
  }

  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
}

export default CursorHydrationFix
