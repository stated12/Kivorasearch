export type ResultType = "web" | "business" | "document";
export type SearchResult = { title: string; url: string; domain: string; snippet: string; provider: string; type: ResultType; date?: string; image?: string; attribution?: string; official?: boolean; label?: string; internal?: boolean };
export type ProviderStatus = "ok" | "disabled" | "no_key" | "no_budget_set" | "daily_cap" | "monthly_cap" | "kill_switch" | "rate_limited" | "error";
export interface SearchProvider { key: string; label: string; env: string; search(q: string, o: { page: number; count: number; country: string; lang?: string }): Promise<{ results: SearchResult[]; hasMore: boolean }>; }
