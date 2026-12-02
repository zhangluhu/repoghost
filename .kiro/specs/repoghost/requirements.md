# Requirements: RepoGhost

## Introduction
RepoGhost shows a public GitHub repository (or the local git repository) as a ghost
pet whose vitals come from real repository signals.

## Requirement 1: Look up a repository
**User story:** As a developer, I want to type `owner/repo` and see its ghost, so that I
can judge the project's health at a glance.

1.1 WHEN the user submits `owner/repo` or a full GitHub URL THEN the system SHALL
    normalize it to `owner/repo` and load that repository's ghost.
1.2 WHEN the page is opened with `?repo=owner/repo` THEN the system SHALL load that
    repository automatically, so ghosts can be shared by link.
1.3 IF the input is not a valid repository name THEN the system SHALL show an error
    without calling the API.
1.4 IF the repository does not exist or the API rate limit is reached THEN the system
    SHALL show a clear, in-theme error message that names the cause.
1.5 The system SHALL make at most 4 GitHub API requests per lookup and SHALL reuse
    cached results younger than 10 minutes.

## Requirement 2: Vitals
**User story:** As a maintainer, I want the ghost's state to be explained by real
metrics, so that I trust it and know what to fix.

2.1 The system SHALL compute four integer scores in [0, 100]: **Satiety** (recency and
    frequency of commits), **Mood** (CI results), **Health** (stale issue/PR backlog and
    TODO count) and **Spirit** (weighted overall score).
2.2 Satiety SHALL never increase when days since the last push increase, and SHALL
    never decrease when the number of commits in the last 30 days increases.
2.3 Mood SHALL never decrease when a failing CI run is replaced with a successful one.
2.4 WHEN a repository has no CI runs THEN Mood SHALL be a neutral 60 and the system
    SHALL say that CI is unknown.
2.5 WHEN a repository is archived OR has not been pushed for more than 365 days THEN the
    ghost state SHALL be `departed`.
2.6 Otherwise the state SHALL follow Spirit: >= 80 `thriving`, >= 60 `content`,
    >= 40 `restless`, >= 20 `sick`, else `fading`.
2.7 The computation SHALL be deterministic and SHALL NOT mutate its input.

## Requirement 3: Ghost display
**User story:** As a user, I want an expressive ghost, so that the state is memorable.

3.1 The ghost's opacity SHALL grow with Spirit (a fading ghost is nearly transparent).
3.2 The ghost's face and animation SHALL differ for each state.
3.3 The system SHALL show each score as a labeled meter with its numeric value.
3.4 The system SHALL show a "haunting log": one line per problem, each naming the metric
    and a concrete action to fix it.
3.5 The UI SHALL respect `prefers-reduced-motion`.

## Requirement 4: Local ghost for Kiro
**User story:** As a developer using Kiro, I want my local repository's ghost to greet
me when a session starts, so that I notice neglect while I work.

4.1 The CLI `node tools/ghost-local.js` SHALL compute vitals for the current git
    repository using the same core as the web app.
4.2 The CLI SHALL count `TODO` and `FIXME` markers in tracked files as a Health input.
4.3 A Kiro `SessionStart` hook SHALL run the CLI and pass its summary to the agent.
4.4 IF the directory is not a git repository THEN the CLI SHALL print a message and exit
    with code 0, so it never breaks a Kiro session.
