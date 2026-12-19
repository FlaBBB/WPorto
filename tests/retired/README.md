# Retired suites (Phase 5B)

`portfolio.spec.ts.txt` and `motion.spec.ts.txt` are the Phase 2A acceptance
suites for the **night-shell release design**. The Phase 5B migration replaced
that design with the five-page candidate on the same routes (`/`, `/about/`,
`/work/`, `/challenges/`, `/writing/`), so these files no longer describe the
site: 43 of their selectors (`.cover-enter`, `.n-nav`, `.reel`, `.sheet-cell`,
`.panel`, `.portal-links`, …) do not exist anywhere in the new build. Checked
against the served 5B output: each of the six pages returns 0 matches for
`.n-nav a`, `.cover-enter`, `.sheet-cell`; only the untouched article keeps
`.n-nav a` (4) and `.n-chapters` (5).

They are kept, renamed `.txt` so Playwright does not pick them up, because they
are the record of what the previous design promised. Nothing is skipped inside
them: the file simply is not a spec any more.

Where each of their 27 tests went is in `../../notes/5b/TEST-MAP.md`: kept (7),
migrated to `tests/production.spec.ts` and `tests/legacy-article.spec.ts`, or
retired because the element it asserted (reel, filter, cover) was removed by
the approved redesign.

The current suites are:

| file | what it covers |
|---|---|
| `tests/production.spec.ts` | the five pages at the root: navigation, skip link, CTAs, Work, About h3, Challenges, Writing, no-JS, small screens, routes and metadata |
| `tests/prod-routes.spec.ts` | the Work-fence regression, the bar's position, standards mode, ids and deep links |
| `tests/legacy-article.spec.ts` | the old article and the 404, which still use the old shell |
| `tests/work-fence-control.spec.ts` | the same fence/bar check, runnable against either build by base URL |
