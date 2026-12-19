// The /api/contribute request body. worker/contribute.ts reads these field names;
// worker/index.test.ts sends this function's output to the Worker to keep both in step.

export interface ContributePayload {
  type: string;
  title: string;
  details: string;
  url: string;
  attribution: string;
  token: string;
}

/** The form's fields, trimmed, plus the Turnstile token. */
export function contributePayload(data: FormData, token: string): ContributePayload {
  const field = (name: string) => String(data.get(name) ?? "").trim();
  return {
    type: field("type"),
    title: field("title"),
    details: field("details"),
    url: field("url"),
    attribution: field("attribution"),
    token,
  };
}
