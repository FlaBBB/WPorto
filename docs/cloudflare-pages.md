# Cloudflare Pages release configuration

The Portfolio Site deploys only through Cloudflare Pages' GitHub integration. There is no Wrangler deployment command, Pages Action, runtime secret, Pages Function, Worker binding, database, or server adapter.

## One-time Cloudflare setup

In **Workers & Pages**, create the `wporto` Pages project by connecting the Cloudflare Workers & Pages GitHub App to `FlaBBB/WPorto`. Configure its Git integration as follows:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | repository root (`/`) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Dependency installation | Cloudflare's npm install step using the committed `package-lock.json` |
| Preview branch control | all branches |

Do not add environment variables, bindings, Functions, a Worker, or a direct-upload deployment path. The GitHub integration creates the Pages build check and a public preview URL for each same-repository pull request. Pushes to `main` use the identical static build configuration for production; a failed build does not replace the previous successful deployment.

## Production custom domain

In the same Cloudflare account as `wporto`, make `flab.my.id` an active zone. In **Workers & Pages** → `wporto` → **Custom domains**, attach `flab.my.id` as the apex domain. Cloudflare then manages the apex Pages DNS record and certificate.

Keep the Astro `site` configuration and rendered canonical URL at `https://flab.my.id`; do not configure a repository base path.

Create two **Bulk Redirects** lists and rules:

| Source URL | Target URL | Status | Required options |
| --- | --- | --- | --- |
| `https://www.flab.my.id` | `https://flab.my.id` | 301 | Preserve query string, subpath matching, preserve path suffix |
| `https://wporto.pages.dev` | `https://flab.my.id` | 301 | Preserve query string, subpath matching, preserve path suffix |

For the `www` rule to receive traffic, add a DNS `A` record named `www` with content `192.0.2.1` and **Proxied** status. It is a redirect placeholder, not an origin address.

Do not attach `www.flab.my.id` to Pages: the Bulk Redirect rule owns that hostname.

The redirect rules and the active zone are Cloudflare account state. They cannot be provisioned by this repository's Git integration, which deliberately has no Cloudflare credentials.

Do not add a catch-all `_redirects` rule to solve these hostname redirects. Pages does not support domain-level redirects in that file; an unconditional path rule would also affect the canonical host and public previews. Use the account-managed rules above. See [Cloudflare Pages redirect documentation](https://developers.cloudflare.com/pages/configuration/redirects/).

`production-acceptance.yml` runs after each `main` push and on manual dispatch. Its browser job waits for the exact deployed commit, then runs Chromium, Firefox, and WebKit acceptance against `https://flab.my.id`. Two independent jobs check the 301 redirect contracts, so an account-level DNS failure cannot prevent UI verification and neither redirect failure hides the other. Redirect failures still fail the workflow; they are not waived. Curl's default certificate verification makes a failed or invalid TLS certificate fail the check.

The editorial release renders the Evidence Ledger as native HTML disclosures, with the first record open and source links always exposed. The Opening sculpture and the decorative sparse star fields on the Writing routes are the only hydrated Svelte islands on the shipped routes; the Evidence Ledger is server-rendered native HTML. The document shell is a vertical Site Rail carrying the mark and the four routes — About, Work, Challenges, and Writing — which becomes a static top bar below 780px; the Opening has no rail. These owner-approved decisions supersede the corresponding older layout and hydration decisions in [specification #6](https://github.com/FlaBBB/WPorto/issues/6); its factual content boundaries remain unchanged.

## Preview browser acceptance

`.github/workflows/pages-preview-acceptance.yml` waits for the public branch alias at `https://<normalized-branch>.wporto.pages.dev`, then runs the existing browser acceptance suite with `PLAYWRIGHT_BASE_URL` set to that URL. The workflow needs no Cloudflare credentials because Cloudflare's GitHub integration performs the deployment. Fork pull requests are skipped because Cloudflare Pages does not create Git-integration previews for them.
The production build writes the public `/.build-metadata.json` file with Cloudflare's `CF_PAGES_COMMIT_SHA`; before testing, the workflow requires that value to equal the pull request head SHA. This prevents a mutable branch alias from passing tests against an earlier deployment.

Cloudflare lowercases a branch alias and replaces non-alphanumeric characters with `-`; the workflow applies the same transformation. Keep the Pages project name `wporto`, or update the workflow URL if the project name changes.

## Verification

`static-acceptance.yml` checks types and builds/tests the static output in all three browser engines on pull requests and `main` pushes, independently of Cloudflare availability. Locally, run `npm ci`, `npx playwright install chromium firefox webkit`, `npm run check`, and `npm test`.

`scripts/ensure-webkit-deps.mjs` runs as the Playwright global setup on every `npm test`. Playwright's WebKit engine is built against one Ubuntu release's system libraries, so a host that has moved past it cannot start the engine at all — Fedora ships ICU 77 while WebKit wants `libicudata.so.74`, and `npx playwright install --with-deps` can only satisfy that through `apt-get`. The script reads which libraries the installed engine actually cannot resolve, downloads the pinned Ubuntu binary packages that provide them (`libicu74`, `libjpeg-turbo8`) and unpacks those shared objects into the engine bundle's own `sys/lib` directory. It is a no-op where the engine already resolves everything, which is the case on the Ubuntu CI runners, and it can also be run on demand with `npm run webkit:deps`. A later `npx playwright install` may clear `sys/lib`; the next `npm test` restores it. If the libraries cannot be supplied, the script warns and the WebKit project fails on its own launch error rather than blocking Chromium and Firefox.

1. For a pull request from `FlaBBB/WPorto`, confirm `Static acceptance`, the Cloudflare Pages build check, and `Pages preview acceptance` pass. Forks still receive static acceptance without Cloudflare credentials.
2. After the approved change reaches `main`, confirm the Pages production deployment completes from the same `npm run build` and `dist` configuration.
3. Confirm `https://flab.my.id/.build-metadata.json` reports that exact commit, `Production acceptance` passes, and a missing nested URL returns the Portfolio Site's recovery page with HTTP 404, not the homepage with HTTP 200.
4. Inspect the deployed desktop and mobile presentation. Treat unresolved DNS or redirect checks as outstanding host configuration, even when the canonical deployment and browser checks succeed.
