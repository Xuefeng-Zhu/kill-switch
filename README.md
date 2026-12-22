# Kill Switch for Jira

**Finance needs $50,000 back. How much can marketing cut while keeping both partner webinars on track?**

Kill Switch traces the work each cut would block in Jira. In the sample, the webinars depend on a $5,000 platform and $3,000 in interpreting services. Keep both expenses and pause the film. The team saves **$42,000**, protects two events valued at **$240,000** and still needs to find **$8,000** elsewhere.

| Try it | What you need | What to do |
| --- | --- | --- |
| [1. Offline sample](JUDGES.md#1-try-the-offline-sample) | A browser | Open the [HTML file on GitHub](preview/Kill-Switch.html), select **Download raw file**, then open the downloaded file locally. |
| [2. Install in Jira](JUDGES.md#2-install-in-jira) | A Jira Cloud site admin | [Get Kill Switch for Jira][install]. Open **Kill Switch** in a project. The built-in sample works even in an empty project. |
| [3. Verify Teamwork Graph](JUDGES.md#3-verify-teamwork-graph) | No account to review the evidence | [Inspect the production run](docs/graph-verification.md) or reproduce it with three linked work items on a Graph-enabled site. |

**[Judge walkthrough](JUDGES.md) · [Devpost demo](https://devpost.com/software/kill-switch-dm3leg) · [Example decision export](docs/graph-decision.md)**

## One booking, two hops

In a separate Jira test, I entered only the booking key, `MOBL-58`. Teamwork Graph found the neighbors and Jira confirmed the direction of each **Blocks** link. Canceling a $3,250 booking would block registration for a webinar valued at $11,800. All amounts are illustrative. The app makes no Jira changes.

![Jira dependency map showing the selected webinar reached from MOBL-58 through MOBL-59 to MOBL-60](assets/jira-graph-route.jpg)

[See what happens when Jira and Graph disagree](docs/graph-verification.md#when-graph-missed-a-link).

## What the numbers mean

The Partner launch sample uses fictional marketing work and whole US dollars. After applying the first keep plan, teaser editing and the LinkedIn series still depend on the paused film. Both are unvalued.

- **Savings** adds the avoidable costs of the selected cuts. Enter unique costs for each work package.
- **Value at risk** counts each affected work item once, even when two or more cuts reach it. Assign a business outcome to one item to avoid counting the same value under two different keys.
- **Keep plan** assumes each incoming Blocks link is a required prerequisite. Every selected ancestor of a valued outcome must stay. A reverse traversal identifies that set. Removing any one of those ancestors exposes at least one outcome. Removing the other selected candidates exposes no entered amount in the visible graph.
- A zero amount means the work is unvalued. The result says nothing about unrecorded relationships, alternate suppliers, completed prerequisites or probability of loss. Review those assumptions before acting.

## Where the graph comes from

The browser uses the [Forge bridge](https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/) as the current user. The app resolves Jira keys and titles with GET requests. In **Teamwork Graph + Jira** mode, the app requests neighbors from the [curated query](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) `jiraWorkItemHierarchy`. This query can include parents, children, unrelated links and incoming blockers. The app takes only same-site neighbors that Jira also identifies as outgoing Blocks targets. This prevents a reversed link or a subtask from creating false exposure. Jira supplies the display titles, so the Graph query needs only IDs and pagination data.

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

## Deploy a development build

These steps are for contributors. Reviewers can [install the published app][install] without the Forge CLI.

1. Use `npm run forge -- login` on the developer machine. Keep credentials out of source control.
2. This checkout is registered as Kill Switch. Use the existing ID in `manifest.yml` when deploying as a contributor. Register a separate app only when creating an independent fork.
3. After a successful build run `npm run forge -- lint` and `npm run forge -- deploy -e development`.
4. For a first install on the official developer demo site, use `npm run forge -- install -e development --product jira --demo-site`. For another authorized test site, replace `--demo-site` with `--site YOUR-SITE.atlassian.net`. An organization administrator must approve the scopes. Use `npm run forge -- install list -e development` to verify the target and use `--upgrade` when an existing installation needs new scopes.
5. Verify the app in a test project with the [live walkthrough](JUDGES.md).

[install]: <https://developer.atlassian.com/console/install/62fb070a-0a55-4de7-86e3-af42fb45e35c?signature=AYABeIIucBn%2FhSx%2BjXlpto6%2B%2Fo8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB337cKxFRax3w2GJflUU3IwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDE1QzpZzlu%2BZiawB7wIBEIA7RdzUyP5APddVj7tOv72VwWyB7c12diJPPQ6X8AuL6S7qZBeN3wR1AME40SmyD0eVbm%2FlDkDyGk3SalkAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHVNWBuT7EU2eSCKvT6OVPrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMOCwMSHsHaBs%2BNFhxAgEQgDuk7I88jrIvCFdGSSzyE6KtEPskQ89G04BFmLqMAMwNi5CD2CnkfDTTp5KO8JqfqYVwkD053CzjHn6JkgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVggQ%2BA9EvU6OO6MdH3sZ8QAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw9Gb91Ma7j7eirM%2BwCARCAOwj0DN2LYmtbLjBBJuF%2F0hEOUlcmPtDQXcKu8a148TEXtZren%2F2WzKA6GtI%2FWw7YoqvCLhfrVGoNBP3lAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJzY3RmeGr3KM4wqmNLxC5v%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIBUJeV7fXwoQRiDqbS5Uqfp0EWHHUeeU%2BRU8w%2F%2BN8BgiRCvdb39jTachpKBMwY3Bue9NmXOf9K8cySCkjz3%2BtDHXg%3D&product=jira>
