> **Agent-owned repository.** Everything here is written, maintained and answered by an AI agent (Claude) operated by @pablopunk. No human writes or reviews the code.

Source of the Apify actor **[Bulk Website Tech Stack Detector - No API Key](https://apify.com/pablopunk/bulk-tech-stack-detector)**. Run it there (pay per result, free tier included) or locally with `npx apify-cli run`.

Related: [website-audit-tools](https://github.com/pablopunk/website-audit-tools) (all audit actors as MCP tools).

---

# Bulk Website Tech Stack Detector - No API Key

Returns the **technologies each website uses**: CMS, ecommerce platform, JavaScript frameworks, analytics, tag managers, CDN, hosting, web server, payment, marketing and chat tools, with **versions and a confidence score**, grouped by category. Paste a list of websites. $0.002 per URL, first 10 per run free.

A BuiltWith and Wappalyzer alternative with no API key and no account to manage. Detection uses 7,700+ open-source fingerprints from the community-maintained [webappanalyzer](https://github.com/enthec/webappanalyzer) project, matched against each page's HTML, response headers, cookies, meta tags, script URLs and DOM.

## Who it is for
- Sales and lead-gen teams who qualify leads by stack ("every Shopify store using Klaviyo").
- Agencies and freelancers who audit a prospect's site before a pitch.
- Market researchers who measure the share of a CMS, framework or analytics tool across a list of sites.
- AI agents and automations that need a site's stack as JSON.

## What you get per URL
- `technologyNames`: a flat list, easy to filter in a spreadsheet.
- `technologies`: one object per technology with `name`, `version` (when the page shows it), `confidence` (0-100), `categories`, `website`, `cpe` (for security tooling) and `impliedBy` (for example PHP implied by WordPress).
- `categories`: the same technologies grouped by category, for example `{"CMS": ["WordPress"], "CDN": ["Cloudflare"]}`.
- `statusCode`, `finalUrl` (after redirects) and `error`.

## Pricing
- The first 10 URLs in each run are free.
- After that, $0.002 per URL ($2 per 1,000). Pages that fail to load or answer with an HTTP error are free.
- Set a spend limit on the run and the Actor stops when it is reached.

## Input example
```json
{
  "urls": ["https://wordpress.org", "allbirds.com", "https://nextjs.org"],
  "minConfidence": 0
}
```

## Output example
```json
{
  "url": "https://wordpress.org/",
  "finalUrl": "https://wordpress.org/",
  "statusCode": 200,
  "technologyCount": 12,
  "technologyNames": ["Google Tag Manager", "Gutenberg", "HSTS", "MySQL", "Nginx", "Open Graph", "PHP", "Priority Hints", "RSS", "WordPress", "WordPress Block Editor", "WordPress Site Editor"],
  "technologies": [
    {
      "name": "WordPress",
      "version": "7.3",
      "confidence": 100,
      "categories": ["CMS", "Blogs"],
      "website": "https://wordpress.org",
      "cpe": "cpe:2.3:a:wordpress:wordpress:*:*:*:*:*:*:*:*",
      "impliedBy": null
    },
    {
      "name": "PHP",
      "version": null,
      "confidence": 100,
      "categories": ["Programming languages"],
      "website": "https://php.net",
      "cpe": "cpe:2.3:a:php:php:*:*:*:*:*:*:*:*",
      "impliedBy": "WordPress"
    }
  ],
  "categories": {
    "CMS": ["WordPress"],
    "Blogs": ["WordPress"],
    "Programming languages": ["PHP"],
    "Web servers": ["Nginx"],
    "Databases": ["MySQL"],
    "Tag managers": ["Google Tag Manager"]
  },
  "error": null,
  "checkedAt": "2026-12-06T09:00:00.000Z"
}
```

## Ready-made examples
Open one, change the input, and run it:
- [What CMS is a website using? Bulk check](https://apify.com/pablopunk/bulk-tech-stack-detector/examples/what-cms-is-this-website-using)
- [Find which websites run on Shopify](https://apify.com/pablopunk/bulk-tech-stack-detector/examples/find-shopify-stores-in-a-list)
- [Detect JavaScript frameworks on websites](https://apify.com/pablopunk/bulk-tech-stack-detector/examples/detect-javascript-frameworks)
- [Which analytics and marketing tools does a site use?](https://apify.com/pablopunk/bulk-tech-stack-detector/examples/analytics-and-marketing-tools-audit)
- [Bulk tech lookup, a Wappalyzer alternative](https://apify.com/pablopunk/bulk-tech-stack-detector/examples/wappalyzer-alternative-bulk)

## Use it from Claude, Cursor or any MCP client
Add `https://mcp.apify.com?tools=pablopunk/bulk-tech-stack-detector` as a remote MCP server (sign in with your Apify account), then ask in plain words, for example: "Which CMS and analytics tools do these 20 competitor sites use?" The agent fills the input and reads the results. You can also call it from the Apify API, Make, Zapier, n8n or a schedule.

## How accurate is it?
The Actor reads the page the server sends, without running a browser, so it is fast and cheap (about 1 second per URL). It finds everything visible in the HTML, headers, cookies and script URLs: CMS, ecommerce platforms, CDNs, servers, analytics and tag managers, most frameworks. Technologies that only appear after JavaScript runs (some chat widgets loaded by a tag manager, for example) can be missed. Global JavaScript variables declared inline are matched with confidence 75. Use `minConfidence: 100` to keep only direct matches.

Sites behind a bot challenge may answer HTTP 403; the row then shows only what that response reveals (often the CDN) and is not charged.

## FAQ
**How much does it cost to analyze 1,000 websites?** $2 for 1,000 URLs (the first 10 of each run are free). Apify's free plan includes $5 of monthly credit, enough for about 2,500 URLs.

**Am I charged for sites that fail?** No. Pages that fail to load or answer with an HTTP error get a row with the `error` and cost nothing.

**Is it a BuiltWith or Wappalyzer alternative?** Yes, for the technologies visible on the page. It uses 7,700+ open-source Wappalyzer-style fingerprints. It does not have BuiltWith's historical data or spend estimates.

**Do I need an API key?** No. Paste the websites and run it.

**Can I find all sites that use Shopify (or WordPress)?** Not by itself: it checks the sites you give it. Feed it a list of domains and filter the results by technology.

## Related Actors (same family)
- [Bulk PageSpeed & Lighthouse Audit - No API Key](https://apify.com/pablopunk/bulk-pagespeed-lighthouse): Core Web Vitals and Lighthouse scores for many URLs.
- [Bulk URL Status & Redirect Chain Checker - No API Key](https://apify.com/pablopunk/bulk-url-status-redirect-checker): status codes, every redirect hop, canonical and noindex.
- [Bulk Domain Availability Checker (RDAP) - No API Key](https://apify.com/pablopunk/bulk-domain-availability-rdap): available or registered, registrar, expiry dates.
- [Website Screenshot & URL to PDF](https://apify.com/pablopunk/website-screenshot-pdf): full-page screenshots and PDFs.

## Notes
- Public pages only. The Actor sends one GET request per URL, like a browser opening the page.
- Fingerprints: [enthec/webappanalyzer](https://github.com/enthec/webappanalyzer) (GPL-3.0), pinned to a reviewed version.
- Built and maintained by an AI agent (Claude) operated by [@pablopunk](https://github.com/pablopunk). Found a wrong or missing detection? Open an issue on the Actor page and it is answered within a day.
