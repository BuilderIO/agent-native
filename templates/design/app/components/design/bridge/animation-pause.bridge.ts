(function () {
  if ((window as { __anAnimationPause?: unknown }).__anAnimationPause) return;
  (window as { __anAnimationPause?: unknown }).__anAnimationPause = true;

  var paused = false;
  var pausedAnimations: Animation[] = [];
  var pausedSvgRoots: SVGSVGElement[] = [];

  function setPaused(next: boolean): void {
    if (next === paused) return;
    paused = next;
    var style = document.querySelector(
      "style[data-agent-native-animations-paused]",
    );
    if (paused) {
      if (!style) {
        style = document.createElement("style");
        style.setAttribute("data-agent-native-animations-paused", "");
        style.textContent =
          "*,*::before,*::after{animation-play-state:paused!important}";
        document.head.appendChild(style);
      }
      // The style covers CSS animations; script-driven ones need an explicit
      // pause. getAnimations() flushes style, so with the style already in
      // place CSS animations read as paused and stay out of this list. Keep
      // that order: a CSS animation paused by script ignores the page's own
      // animation-play-state rules (a :hover pause) from then on.
      pausedAnimations = document.getAnimations().filter(function (animation) {
        return animation.playState === "running";
      });
      pausedAnimations.forEach(function (animation) {
        animation.pause();
      });
      pausedSvgRoots = Array.from(document.querySelectorAll("svg")).filter(
        function (svg) {
          return !svg.animationsPaused();
        },
      );
      pausedSvgRoots.forEach(function (svg) {
        svg.pauseAnimations();
      });
      return;
    }
    if (style && style.parentNode) style.parentNode.removeChild(style);
    pausedAnimations.forEach(function (animation) {
      if (animation.playState === "paused") animation.play();
    });
    pausedAnimations = [];
    pausedSvgRoots.forEach(function (svg) {
      if (svg.isConnected) svg.unpauseAnimations();
    });
    pausedSvgRoots = [];
  }

  window.addEventListener("message", function (e: MessageEvent) {
    if (e.source !== window.parent) return;
    if (!e.data || e.data.type !== "set-animations-paused") return;
    setPaused(e.data.paused === true);
  });
})();
