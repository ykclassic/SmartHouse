# Live two-browser Neon Realtime acceptance

This is a real-system acceptance test. It does not mock the Neon Realtime SDK, application APIs, cookies, credentials, PostgreSQL, or browser network. It launches two isolated Playwright browser contexts against the same Development Preview and checks that a controller mutation reaches a separate display through a live Neon Realtime WebSocket.

## Safety boundary

- Use only the SmartHouse Development Neon branch and a Development Vercel Preview.
- Do not use Production credentials, URLs, database, or deployment.
- Use two distinct credentials issued by the owner workspace for the same house session: one `controller`, one `display`.
- The test changes the porch-light state twice and restores its initial value. Run only against a disposable acceptance house/session.
- Do not commit raw credentials, add them to GitHub Actions logs/artifacts, or paste them into source control.
- Keep Vercel Deployment Protection enabled. The Preview must be reachable by the authenticated browser/test identity; do not disable protection to make the test pass.

## Prerequisites

1. The target Preview is READY and its exact hostname is in the Development Neon Realtime allowed-origin list.
2. The Preview is configured with Development-only `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `NEON_REALTIME_URL`, and `NEON_REALTIME_SECRET`.
3. Sign in to the Preview as a verified owner and create/use a dedicated acceptance house session.
4. Issue one controller credential and one display credential for that same session. Keep the raw tokens available locally; the server stores only their hashes.
5. Export `PLAYWRIGHT_STORAGE_STATE` pointing to a locally stored Playwright storage-state JSON created from an authorized Preview browser session when Vercel SSO protection is enabled. The two contexts load independent copies of this state. Protect this file as an authentication secret and never commit it. If the browser state cannot pass Preview protection, report the run BLOCKED, not passed.

## Run

Use Node/npm with the repository dependencies installed. Set the values only in the local shell or an untracked local environment file. Never use shell tracing (`set -x`) while credentials are present.

```bash
export PLAYWRIGHT_BASE_URL="https://<development-preview-host>"
export PLAYWRIGHT_STORAGE_STATE="$HOME/.config/smarthouse/preview-storage-state.json"
export SMARTHOUSE_ACCEPTANCE_SESSION_ID="<house-session-uuid>"
export SMARTHOUSE_ACCEPTANCE_CONTROLLER_CREDENTIAL="<controller-token>"
export SMARTHOUSE_ACCEPTANCE_DISPLAY_CREDENTIAL="<display-token>"
export SMARTHOUSE_ACCEPTANCE_ALLOW_MUTATION="true"
npm run test:e2e:live
```

The test is deliberately skipped unless all five variables are present, including the explicit mutation opt-in.

## What constitutes a pass

- Two separate Playwright BrowserContexts are created; cookies and storage are not shared.
- Controller and display each exchange their own real bearer credential for path-scoped HttpOnly cookies.
- Both pages establish a WebSocket connection to the configured Realtime endpoint.
- The display reports its subscription state as `live`.
- A porch-light mutation from the controller is observed in the display's Realtime state diagnostics, and the state version increases.
- The test restores the initial porch-light value before closing both contexts.

A successful HTTP response, an initial state snapshot, or a passing mocked/unit test is not sufficient. The actual WebSocket and cross-browser state change are required.

## Evidence and limitations

Run output should be retained with the commit SHA, Preview URL, Neon branch name, browser/version, timestamp, and Playwright trace on failure. Do not include credential values or HttpOnly cookie contents.

This test proves the live controller-to-display propagation path. It does not by itself prove credential revocation, expiry, capability renewal after revocation, reconnect after a network interruption, cross-role negative authorization, mobile performance, or multi-controller convergence. Those remain separate acceptance gates and must not be inferred from this test.
