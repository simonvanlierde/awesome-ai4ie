// Where the site and its repo live: the one place to change when the repo moves
// or a custom domain goes live. astro.config.mjs, the components, the pages and
// scripts/a11y.mjs all read it. MAINTAINING.md lists what else to redo by hand.

export const owner = "simonvanlierde";
export const repo = "awesome-ai4ie";

/** Custom domain without `https://`, such as "ai4ie.org". Empty builds the site
 * under `basePath` for `<owner>.github.io`, which no workflow deploys. */
export const domain = "ai4ie.org";

// TODO: this invite can expire. A Discord admin should replace it with a
// permanent, revocable invite or a vanity link.
export const discordUrl = "https://discord.gg/zhHAZakXHX";

export const repoUrl = `https://github.com/${owner}/${repo}`;
export const site = domain ? `https://${domain}` : `https://${owner}.github.io`;
/** The path the site is served under, without a trailing slash: "" at a domain's root. */
export const basePath = domain ? "" : `/${repo}`;
