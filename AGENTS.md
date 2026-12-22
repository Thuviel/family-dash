# Agent rules

## Workflow and deployment

- After completing every task that changes files in this repository, run `npm test` and `npm run test:e2e` to verify the build, then commit the changes and run `git push` to `origin` (`main`).
- Pushing to `main` automatically triggers a Cloud Build and Cloud Run deployment, which typically takes about 1.5 to 2 minutes to go live.
- Once the new revision is live, open dashboards detect the updated build version on the next sync (every 5 minutes, on manual refresh, or when returning to the tab) and reload automatically when idle (with no open modals, settings drawer, or active form input).
- Never commit secrets, OAuth credentials, or personal family data (keep `src/js/config.js` untracked and gitignored).
