# Teamwork Graph verification in Jira

**December 22, 2026 · Published Forge app on a Jira Cloud test site**

Can a reviewer discover a webinar at risk by entering only the platform booking? I tested this in the installed app with three synthetic Jira work items. I also checked a separate case where Jira and Graph disagreed. The screenshots below are cropped from the running app. The [Devpost video](https://devpost.com/software/kill-switch-dm3leg) replays the first scenario at **1:21**.

## One key reached two downstream items

I chose **Load from Jira → Teamwork Graph + Jira** and entered only `MOBL-58`. Kill Switch found registration and the webinar on successive hops. I supplied illustrative estimates for the booking cost and webinar value after loading the map.

![Installed Kill Switch app showing Teamwork Graph + Jira, $3,250 estimated savings and $11,800 at risk](../assets/jira-graph-source.jpg)

Selecting the webinar shows why cutting the booking affects it. The registration work item has no entered value, but the dependency still carries through to the webinar.

![Selected MOBL-60 showing the path from MOBL-58 through MOBL-59 and one unvalued dependency](../assets/jira-graph-route.jpg)

| Decision | Estimated savings | Entered value at risk | Downstream items at risk |
| --- | ---: | ---: | ---: |
| Cut the platform booking | $3,250 | $11,800 | 2 |
| Apply the keep plan | $0 | $0 | 0 |

I downloaded the [decision before applying the plan](graph-decision.md). It records the data source, both directed links and the unvalued registration step. The published copy omits the precise time and the repeated test prefix on issue titles. The synthetic keys, amounts and relationships are unchanged.

## When Graph missed a link

On the same site I tried a separate preloaded issue, `MOBL-40`. Jira reported an outgoing **Blocks** link to `MOBL-43`. Graph did not return that neighbor. The app named the missing link and kept the previous scenario, including its estimates.

![Teamwork Graph and Jira load dialog warning that the link from MOBL-40 to MOBL-43 was missing from Graph](../assets/jira-graph-gap.jpg)

I explicitly selected **Jira only** and loaded the same key. That produced `MOBL-40 → MOBL-43 → MOBL-47` with the badge **Jira only · Graph not checked**. This comparison establishes that the two sources differed at test time. It does not establish the cause or guarantee the gap will persist.

## What the Graph check contributes

1. [Forge Bridge queries Teamwork Graph](../src/live.ts) with `jiraWorkItemHierarchy` under the current user's access. Each hop returns neighboring work item IDs.
2. Jira supplies titles and the direction of **Blocks** relationships. A Graph neighbor can also be a parent, child or incoming blocker. The default mode follows a link only when the same-site Graph neighbor is also an outgoing Blocks target in Jira.
3. The [decision engine](../src/engine.ts) uses those confirmed links to trace exposure and identify necessary prerequisites. A visible disagreement can change which items enter the simulation. Missing permissions or indexing gaps can still hide relationships.

The offline sample and browser fixtures exercise the calculation and UI. They make no live Graph requests. To repeat the installed-app test with your own keys, follow the [live walkthrough](../JUDGES.md#3-verify-teamwork-graph).
