# Workshop XR

Adaptive workforce training for Realms 2.0. Workers train on a 3D centrifugal pump and a caliper inspection station. Supervisors create worker accounts, compare assessments, and record observed practical sign-offs.

## Local launch

Install Node.js 24 and run `npm ci`. Set `SUPERVISOR_USERNAME` and `SUPERVISOR_PASSWORD` in your environment, then run `npm start` and open `http://localhost:3000`. The initial password must contain at least 12 characters. These variables seed the first account. Changing them after the account exists does not change its password.

Local development uses a PostgreSQL-compatible database in `.workshop-db/` by default. Set `DATABASE_URL` to test against a PostgreSQL server. Production requires PostgreSQL and sets a Secure session cookie.

## Worker and supervisor flow

1. Sign in as **Supervisor**, create a worker account, then provide the worker their credentials.
2. Sign in as **Worker**. Use Practice for hints and Assessment to record an independent score. On the quality station, slide and close the caliper, capture the reading, then compare it with the allowed tolerance.
3. Sign in as the same worker on a second device to see the shared assessment history. Supervisors see updates on refresh, when returning to the tab, or within about 15 seconds while viewing the dashboard.
4. In the supervisor view, choose a workshop to compare current assessment versions. Workers are ranked by readiness and then score, and ties share a rank. Review scores and missed skills before observing a separate physical assessment and recording sign-off.

This version starts a new shared account history. Earlier browser-only attempts stay in the original browser storage and are excluded from authenticated rankings.

## Render deployment

1. In [Render Blueprints](https://dashboard.render.com/blueprints), connect the GitHub repository and select the `main` branch.
2. Create a separate free Neon project for Workshop XR. Copy its PostgreSQL connection string with TLS enabled.
3. Use `render.yaml` and enter that string as `DATABASE_URL` alongside the initial supervisor username and password in Render’s secret fields.
4. Apply the Blueprint. When the web service becomes live, open its URL and check `/healthz` before signing in.

The Blueprint creates the free web service in Singapore. The separate Neon project stores its database records. [Neon free plan limits](https://neon.com/docs/introduction/plans)

## Remaining validation

- Review workshop criteria with an instructor and run supervised equipment assessments.
- **Inspect in VR** appears on browsers with immersive WebXR support and enables controller-based part inspection. Test this on a physical headset. The full assessment and caliper controls currently run in the browser view.
