/* SVG ghost renderer. One face per state; opacity follows spirit. */
(function (root) {
  "use strict";

  var BODY = "M100 18 C55 18 30 52 30 98 L30 182 Q42 168 54 182 Q66 196 78 182 Q90 168 100 182 " +
    "Q112 196 124 182 Q136 168 148 182 Q160 196 170 182 L170 98 C170 52 145 18 100 18 Z";

  var FACES = {
    thriving:
      '<path class="eye" d="M68 86 Q78 72 88 86" />' +
      '<path class="eye" d="M112 86 Q122 72 132 86" />' +
      '<path class="mouth fill" d="M76 112 Q100 140 124 112 Z" />' +
      '<circle class="blush" cx="66" cy="108" r="7" /><circle class="blush" cx="134" cy="108" r="7" />',
    content:
      '<ellipse class="eye fill" cx="78" cy="88" rx="7" ry="10" />' +
      '<ellipse class="eye fill" cx="122" cy="88" rx="7" ry="10" />' +
      '<path class="mouth" d="M84 116 Q100 128 116 116" />',
    restless:
      '<ellipse class="eye fill" cx="78" cy="90" rx="7" ry="8" />' +
      '<ellipse class="eye fill" cx="122" cy="90" rx="7" ry="8" />' +
      '<path class="brow" d="M66 74 L88 80" /><path class="brow" d="M134 74 L112 80" />' +
      '<path class="mouth" d="M84 122 L116 122" />',
    sick:
      '<path class="eye" d="M70 82 L86 96 M86 82 L70 96" />' +
      '<path class="eye" d="M114 82 L130 96 M130 82 L114 96" />' +
      '<path class="mouth" d="M80 124 Q88 116 96 124 Q104 132 112 124 Q118 118 122 122" />',
    fading:
      '<ellipse class="eye hollow" cx="78" cy="90" rx="10" ry="14" />' +
      '<ellipse class="eye hollow" cx="122" cy="90" rx="10" ry="14" />' +
      '<ellipse class="mouth hollow" cx="100" cy="126" rx="8" ry="11" />',
    departed:
      '<path class="eye" d="M70 88 Q78 94 86 88" /><path class="eye" d="M114 88 Q122 94 130 88" />' +
      '<path class="mouth" d="M90 120 Q100 116 110 120" />'
  };

  var TOMB =
    '<g class="tomb">' +
    '<path d="M40 250 L40 200 Q40 168 70 168 L130 168 Q160 168 160 200 L160 250 Z" />' +
    '<text x="100" y="212" text-anchor="middle">R.I.P.</text>' +
    '<rect x="10" y="248" width="180" height="10" rx="4" />' +
    "</g>";

  function svg(state, opacity) {
    var face = FACES[state] || FACES.content;
    var departed = state === "departed";
    return (
      '<svg class="ghost-svg" viewBox="0 0 200 260" role="img" aria-label="Ghost is ' + state + '">' +
      '<defs><radialGradient id="glow" cx="50%" cy="40%" r="60%">' +
      '<stop offset="0%" stop-color="var(--ghost-core)" /><stop offset="100%" stop-color="var(--ghost-edge)" />' +
      "</radialGradient></defs>" +
      (departed ? TOMB : '<ellipse class="shadow" cx="100" cy="244" rx="52" ry="8" />') +
      '<g class="ghost-body" style="opacity:' + opacity + '">' +
      '<path class="body" d="' + BODY + '" fill="url(#glow)" />' +
      '<g class="face">' + face + "</g>" +
      "</g></svg>"
    );
  }

  function render(container, vitals) {
    var opacity = RepoGhostVitals.ghostOpacity(vitals.spirit, vitals.state);
    container.className = "ghost ghost--" + vitals.state;
    container.innerHTML = svg(vitals.state, opacity);
  }

  root.RepoGhostRenderer = { render: render };
})(self);
