/* UI wiring for RepoGhost. */
(function () {
  "use strict";

  var V = self.RepoGhostVitals;
  var $ = function (id) { return document.getElementById(id); };
  var STATE_TEXT = {
    thriving: "Thriving",
    content: "Content",
    restless: "Restless",
    sick: "Sick",
    fading: "Fading away",
    departed: "Departed"
  };

  function daysText(d) {
    if (d === null || d === undefined || !isFinite(d)) return "never pushed";
    if (d < 1) return "pushed today";
    var n = Math.floor(d);
    return "last push " + n + " day" + (n === 1 ? "" : "s") + " ago";
  }

  function details(m) {
    var decided = m.ciRuns.filter(function (r) {
      return ["success", "failure", "timed_out", "startup_failure"].indexOf(r.conclusion) >= 0;
    });
    var ok = decided.filter(function (r) { return r.conclusion === "success"; }).length;
    var ci = decided.length ? ok + " of last " + decided.length + " CI runs passed" : "no CI runs found";
    var commits = m.commits30d >= 100 ? "100+" : String(m.commits30d);
    return {
      satiety: daysText(m.pushedDaysAgo) + " · " + commits + " commits in 30 days",
      mood: ci,
      health: m.staleSample.stale + " of " + m.staleSample.sampled + " oldest open issues/PRs stale · " + m.openIssues + " open"
    };
  }

  function setMeter(name, value, detail) {
    $("m-" + name).value = value;
    $("v-" + name).textContent = value;
    if (detail !== undefined) $("d-" + name).textContent = detail;
  }

  function show(data) {
    var vitals = V.computeVitals(data.metrics);
    var r = data.repo;
    var d = details(data.metrics);

    RepoGhostRenderer.render($("ghost"), vitals);
    $("state-label").textContent = STATE_TEXT[vitals.state];
    $("state-label").className = "state-label state-label--" + vitals.state;
    document.body.dataset.state = vitals.state;

    $("repo-link").textContent = r.fullName;
    $("repo-link").href = r.url;
    $("repo-desc").textContent = r.description;
    setMeter("satiety", vitals.satiety, d.satiety);
    setMeter("mood", vitals.mood, d.mood);
    setMeter("health", vitals.health, d.health);
    setMeter("spirit", vitals.spirit);

    $("btn-feed").href = r.url + "/commits";
    $("btn-heal").href = r.url + "/issues?q=is%3Aopen+sort%3Aupdated-asc";
    $("btn-calm").href = r.url + "/actions";

    var log = $("log");
    log.innerHTML = "";
    vitals.log.forEach(function (line) {
      var li = document.createElement("li");
      li.className = "log--" + line.level;
      li.textContent = line.text;
      log.appendChild(li);
    });

    $("result").hidden = false;
  }

  var current = 0;
  async function summon(input) {
    var name = V.parseRepo(input);
    if (!name) {
      $("status").textContent = "That is not a repository name. Use owner/repo, for example facebook/react.";
      $("status").className = "status status--error";
      return;
    }
    var ticket = ++current;
    $("repo-input").value = name;
    $("status").textContent = "Summoning the ghost of " + name + "…";
    $("status").className = "status status--loading";
    history.replaceState(null, "", "?repo=" + encodeURIComponent(name));
    try {
      var data = await RepoGhostGitHub.fetchRepoMetrics(name);
      if (ticket !== current) return;
      $("status").textContent = "";
      $("status").className = "status";
      show(data);
    } catch (e) {
      if (ticket !== current) return;
      $("status").textContent = e.message || "Something went bump in the night.";
      $("status").className = "status status--error";
    }
  }

  $("summon").addEventListener("submit", function (ev) {
    ev.preventDefault();
    summon($("repo-input").value);
  });

  document.querySelectorAll("[data-repo]").forEach(function (b) {
    b.addEventListener("click", function () { summon(b.getAttribute("data-repo")); });
  });

  $("share").addEventListener("click", function () {
    var url = location.href;
    var done = function () { $("share").textContent = "Link copied"; setTimeout(function () { $("share").textContent = "Copy link to this ghost"; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt("Copy this link:", url); });
    else prompt("Copy this link:", url);
  });

  $("ghost").addEventListener("click", function () {
    var g = $("ghost");
    g.classList.remove("boo");
    void g.offsetWidth; // restart animation
    g.classList.add("boo");
  });

  // Point the footer at this repo when hosted on GitHub Pages (user.github.io/repo).
  var host = location.hostname.match(/^([^.]+)\.github\.io$/);
  if (host) {
    var repoName = location.pathname.split("/").filter(Boolean)[0];
    $("source-link").href = "https://github.com/" + host[1] + (repoName ? "/" + repoName : "");
  }

  function tokenStatus(text) {
    $("token-input").value = "";
    $("token-input").placeholder = RepoGhostGitHub.getToken() ? "Token saved in this browser" : "github_pat_…";
    if (text) { $("status").textContent = text; $("status").className = "status"; }
  }
  $("token-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var t = $("token-input").value.trim();
    if (!t) return;
    RepoGhostGitHub.setToken(t);
    tokenStatus("Token saved. Summon again.");
  });
  $("token-clear").addEventListener("click", function () {
    RepoGhostGitHub.setToken("");
    tokenStatus("Token removed.");
  });
  tokenStatus();

  var initial = new URLSearchParams(location.search).get("repo");
  if (initial) summon(initial);
})();
