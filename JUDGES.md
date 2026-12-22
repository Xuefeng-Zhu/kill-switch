# Try Kill Switch

Choose any of the three paths below. The [Devpost video](https://devpost.com/software/kill-switch-dm3leg) shows the fictional launch first. At **1:21** it replays a Jira test from the exported decision. The [production screenshots and export](docs/graph-verification.md) are available without a Jira account.

## 1. Try the offline sample

1. Open [Kill-Switch.html](preview/Kill-Switch.html). GitHub displays the source. Click **Download raw file** in the file toolbar, then open the downloaded HTML in a browser. No server, build or account is required.
2. Look for **Partner launch** and the **Sample** badge. All three candidates start on **Cut**. Select **MKT-48 · LATAM partner webinar** and scroll below the map. Registration and Spanish audio give two paths to the same webinar. Its $90,000 estimate counts once.
3. Select **Apply keep plan**. The platform and interpreters stay funded. The film cut still blocks teaser editing and the LinkedIn series.
4. Select the pencil beside **MKT-49 · LinkedIn teaser series**. In **Value ($)** enter `60000` using digits only. Select **Save estimates**. The app now recommends keeping the film, too. Apply the plan again.

| Checkpoint | Estimated savings | Entered value at risk | Downstream at risk |
| --- | ---: | ---: | ---: |
| All three cuts | $50,000 | $240,000 | 6 |
| Keep the platform and interpreters | $42,000 | $0 | 2 |
| Give MKT-49 a value | $42,000 | $60,000 | 2 |
| Keep the film as well | $0 | $0 | 0 |

Choose **Reset sample** to start over. **Load from Jira** requires the installed Forge app.

## 2. Install in Jira

1. As a Jira Cloud site admin, open the [Forge installation page][install] and choose **Get app**. Select your test site. Jira is the only product required.
2. Review the two read permissions for Jira issue data and Teamwork Graph work items, then select **Install**. If the page says the app is already installed, go directly to the project.
3. Open a Jira project and choose **Kill Switch** in its navigation. Check **More tabs** if needed. No Forge CLI, API key or sample issue creation is required.
4. Start with the [sample steps](#1-try-the-offline-sample) from step 2. To read live data, continue below.

The app uses your current access. Estimates stay in page memory. Reloading or successfully loading a new scenario clears them. **Export Markdown** includes work item keys, titles and amounts, so share it only with authorized reviewers.

## 3. Verify Teamwork Graph

**No Graph access?** [Inspect the two-hop result and a missing-link warning](docs/graph-verification.md), then [read the exported decision](docs/graph-decision.md). The example keys belong to a test site and will not resolve on your site.

For a live check, use the installed app on a Graph-enabled site. Choose a three-item chain you can view. To match the counts below, use a chain with just the two outgoing **Blocks** links shown here. If you need to set one up in a disposable project, use **Add linked work item → blocks** twice and allow time for indexing.

| Example key | Work item | Outgoing link |
| --- | --- | --- |
| DEMO-1 | Book the platform | blocks DEMO-2 |
| DEMO-2 | Open registration | blocks DEMO-3 |
| DEMO-3 | Host the webinar | None |

1. Select **Load from Jira**. Keep **Teamwork Graph + Jira** selected. Enter **only the first key** from your own chain and load it. Additional starting keys would become separate cut candidates.
2. Check the source badge and both arrows. Open **Edit estimates**. Enter `3250` as the first item's **Cost** and `11800` as the last item's **Value**. Leave other fields at zero. Select **Save estimates**.
3. Select the webinar. Its path should pass through registration. Expect **$3,250 saved**, **$11,800 at risk** and one unvalued downstream item.
4. Before applying the plan, choose **Export Markdown → Download .md**. Check the source, both directed links and the amounts against the [example export](docs/graph-decision.md).
5. Choose **Apply keep plan**. Savings, entered exposure and the downstream count should all fall to zero. Choose **Back to sample** to finish.

### If the expected chain is missing

Check the starting key, visibility and link direction. The first issue must **block** the second. A custom link type or a reversed link may look related in Jira but will not match the standard outgoing **Blocks** relationship.

If no links match, the prior scenario stays in place. If only some links match, review the **Incomplete graph** warning before using the totals. For comparison, choose **Load from Jira → Jira only** and repeat the first key. That mode skips Graph and is labeled separately in the UI and export. A Jira-only result cannot verify Graph access.

[install]: <https://developer.atlassian.com/console/install/62fb070a-0a55-4de7-86e3-af42fb45e35c?signature=AYABeIIucBn%2FhSx%2BjXlpto6%2B%2Fo8AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB337cKxFRax3w2GJflUU3IwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDE1QzpZzlu%2BZiawB7wIBEIA7RdzUyP5APddVj7tOv72VwWyB7c12diJPPQ6X8AuL6S7qZBeN3wR1AME40SmyD0eVbm%2FlDkDyGk3SalkAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHVNWBuT7EU2eSCKvT6OVPrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMOCwMSHsHaBs%2BNFhxAgEQgDuk7I88jrIvCFdGSSzyE6KtEPskQ89G04BFmLqMAMwNi5CD2CnkfDTTp5KO8JqfqYVwkD053CzjHn6JkgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVggQ%2BA9EvU6OO6MdH3sZ8QAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw9Gb91Ma7j7eirM%2BwCARCAOwj0DN2LYmtbLjBBJuF%2F0hEOUlcmPtDQXcKu8a148TEXtZren%2F2WzKA6GtI%2FWw7YoqvCLhfrVGoNBP3lAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJzY3RmeGr3KM4wqmNLxC5v%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIBUJeV7fXwoQRiDqbS5Uqfp0EWHHUeeU%2BRU8w%2F%2BN8BgiRCvdb39jTachpKBMwY3Bue9NmXOf9K8cySCkjz3%2BtDHXg%3D&product=jira>
