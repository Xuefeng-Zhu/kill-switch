# Try Kill Switch

## One minute with the sample

Open **Kill Switch** in the Jira project navigation (check **More tabs** if needed) or launch the offline HTML. The **Sample** badge identifies the fictional Partner launch data. No Jira tasks are modified.

1. Start with all three switches on **Cut**. The proposed cuts save $50,000 and put $240,000 of entered value at risk.
2. Select **MKT-48 · LATAM partner webinar**. Scroll below the map to inspect the two paths through registration and Spanish audio. The webinar counts once, for $90,000.
3. Choose **Apply keep plan**. The platform and interpreters stay funded. Savings drop to $42,000 and entered exposure drops to $0. Two downstream items without values are still at risk.
4. Change the value of **MKT-49** to $60,000. Notice that the film is now also needed to protect the new amount. Export Markdown to review the estimated costs and affected relationships.
5. Choose **Reset sample** to start over.

## Test real Teamwork Graph data in Jira

Use a test site with the app installed, graph access enabled and a user who can view the linked work items. The portable HTML cannot access Jira.

On your own Jira site, create three test stories or choose three existing ones. Use your actual keys in place of these examples. On the first story, use **Add linked work item** and select **blocks** to link to the second story. Repeat on the second story to link to the third. Allow time for indexing.

| Issue | Test story | Outgoing link |
| --- | --- | --- |
| DEMO-1 | Book partner webinar platform | blocks DEMO-2 |
| DEMO-2 | Open partner registration | blocks DEMO-3 |
| DEMO-3 | Host the partner webinar | none |

1. Select **Load from Jira**. Keep **Teamwork Graph + Jira** selected. Enter only `DEMO-1` and check that the map shows all three stories and both links in order.
2. Open **Edit estimates**. Set the cost of DEMO-1 to 3250 and the value of DEMO-3 to 11800. Save. The cut should show $3,250 in savings and $11,800 at risk.
3. Select DEMO-3. Its path must pass through DEMO-2. Choose **Export Markdown** before applying the plan to see the source and both affected links.
4. Choose **Apply keep plan**. Check that both amounts and the count of downstream items at risk fall to zero.
5. To compare with Jira directly, choose **Jira only** in the load dialog and repeat the steps. The badge and export should identify the source.
6. Choose **Back to sample**. Reloading also clears the estimates.

If Graph has no usable links, the app keeps the prior scenario. Some preloaded demo issues were missing from Graph during testing. Check any incomplete graph warning against Jira before relying on the estimates.
