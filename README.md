# Kill Switch for Jira

Which work can we pause without putting a customer commitment at risk? Kill Switch explores that question on a read-only Jira project page. It uses Atlassian Teamwork Graph to find downstream work, then compares the proposed cuts with the least work you need to keep to protect the amounts you entered.

[Open the standalone sample](preview/Kill-Switch.html) in a browser or [follow the reviewer walkthrough](JUDGES.md). The standalone file needs no account or server. Live loading is available only inside Forge.

## What the numbers mean

The sample uses fictional marketing work and whole US dollars. Cutting three work packages saves an estimated $50,000 and exposes two webinars valued at $240,000 in total. Keeping the webinar platform and interpreters costs $8,000. The revised plan saves $42,000. Its film and teaser work still show up as affected even though nobody has assigned those outcomes a monetary value.

- **Savings** adds the avoidable costs of the selected cuts. Enter unique costs for each work package.
- **Value at risk** counts each affected work item once, even when two or more cuts reach it. Assign a business outcome to one item to avoid counting the same value under two different keys.
- **Keep plan** assumes each incoming Blocks link is a required prerequisite. Every selected ancestor of a valued outcome must stay. A reverse traversal identifies that set. Removing any one of those ancestors exposes at least one outcome. Removing the other selected candidates exposes no entered amount in the visible graph.
- A zero amount means the work is unvalued. The result says nothing about unrecorded relationships, alternate suppliers, completed prerequisites or probability of loss. Review those assumptions before acting.

## Where the graph comes from

The browser uses the [Forge bridge](https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/) as the current user. The app resolves Jira keys and titles with GET requests. In **Teamwork Graph + Jira** mode, the app requests neighbors from the [curated query](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) `jiraWorkItemHierarchy`. This query can include parents, children, unrelated links and incoming blockers. The app takes only same-site neighbors that Jira also identifies as outgoing Blocks targets. This prevents a reversed link or a subtask from creating false exposure. The Graph request uses a named operation and asks for IDs only. The development site rejected the documented `title` field and reported an unsupported operation for the `kinds` filter.

**Jira only** is an explicit choice for sites with indexing gaps. It follows outgoing Blocks directly without calling Teamwork Graph. The badge and export identify this choice. A failed Graph load leaves the current scenario in place and never switches sources automatically.

The traversal accepts up to 5 starting keys, goes up to 4 hops and caps results at 24 issues, 48 Jira lookups and 3 pages per work item. Each operation times out after 15 seconds with a 90-second overall deadline. The app flags known partial results. Permissions and indexing can hide data without a warning. Only visible work on the current cloud site is supported.

Dollar amounts are user estimates. The app keeps the scenario in page memory, makes no Jira writes, and uses no external services or application storage. Reloading loses edits. A downloaded Markdown file contains issue titles, keys and estimates. Treat it like the underlying project data.

## Build and verification

Use Node 24.22.1 or a later 24.x release. The tested version appears in `.nvmrc`.

```sh
npm ci
npm run check
npm run test:browser
```

The check runs Vitest, TypeScript, Vite, the local Forge manifest validator and the portable HTML build. The browser test needs Google Chrome. It tests the sample at four widths and loads the production assets inside a simulated Jira host. Its bridge responses are fixtures. A separate Forge test on December 22, 2026 verified a fresh three-story chain through Teamwork Graph and Jira, including the downloaded decision. See [the walkthrough](JUDGES.md) to reproduce it. Run `npm run dev` to develop locally.

## Forge development installation

1. Use `npm run forge -- login` on the developer machine. Keep credentials out of source control.
2. This checkout is registered as Kill Switch. Use the existing ID in `manifest.yml` when deploying as a contributor. Register a separate app only when creating an independent fork.
3. After a successful build run `npm run forge -- lint` and `npm run forge -- deploy -e development`.
4. For a first install on the official developer demo site, use `npm run forge -- install -e development --product jira --demo-site`. For another authorized test site, replace `--demo-site` with `--site YOUR-SITE.atlassian.net`. An organization administrator must approve the scopes. Use `npm run forge -- install list -e development` to verify the target and use `--upgrade` when an existing installation needs new scopes.
5. Verify the app in a test project with the [live walkthrough](JUDGES.md). A production sharing link needs a separate production deployment and distribution configuration.
