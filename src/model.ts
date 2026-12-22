// Shared public contract. Directed edge from prerequisite to work that needs it.
// All figures are whole US dollars entered by the user, never inferred from Jira.
export type Item = { id: string; title: string; cost: number; value: number; candidate: boolean };
export type Link = { from: string; to: string };
export type Scenario = { name: string; items: Item[]; links: Link[]; source: 'sample' | 'live' | 'jira'; warnings: string[] };
export type Result = {
  cut: string[]; // ids explicitly removed
  affected: string[]; // reachable downstream ids excluding cut ids
  exposed: string[]; // value-bearing ids lost including cuts, deduplicated
  savings: number; // sum of costs of cuts only
  exposure: number; // sum of values of exposed items
  paths: Record<string,string[]>; // shortest causal path for each lost id starting at a cut, incl cut itself
  retain: string[]; // minimal subset of cuts to restore so no positive-value item is lost
  retainCost: number;
  safeSavings: number; // savings if retain applied, considering only entered graph and values
};
export type LiveOptions = { mode?: 'graph' | 'jira'; signal?: AbortSignal; onProgress?: (message: string)=>void };
