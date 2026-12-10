# wcag-a11y-design-mcp — 100% Offline WCAG 2.2 Accessibility & Design Tokens MCP Server

Zero-dependency, **100% offline (zero network calls)** Node.js 20+ **Model Context Protocol (MCP)** server (`2024-11-05` `stdio` JSON-RPC 2.0) that gives **Claude Desktop, Cursor, Windsurf, and VS Code** 5 deterministic WCAG 2.2 contrast, HTML/JSX ARIA accessibility, CSS focus/motion, and W3C Design Tokens tools.

## Included MCP Tools (5)
| Tool | What It Checks / Generates |
|---|---|
| `check_wcag_contrast` | Exact WCAG 2.2 relative luminance & contrast ratio (`AA Normal 4.5:1`, `AA Large 3:1`, `AAA Normal 7:1`, `AAA Large 4.5:1`) + compliant foreground color suggestion |
| `audit_html_accessibility` | Audits HTML/JSX for missing `alt`, icon-only buttons without `aria-label`, positive `tabindex`, clickable `<div>`/`<span>`, missing `<main>` landmark & skipped heading levels |
| `audit_css_a11y_and_tokens` | Detects `outline: none` without `:focus-visible`, missing `prefers-reduced-motion`, sub-12px fonts, `!important` overuse & custom property count |
| `validate_design_tokens_w3c` | Validates W3C Design Tokens JSON (`$value`/`$type`) and exports ready-to-paste CSS `:root` variables |
| `generate_accessible_palette` | Generates a 50–950 tint/shade scale from any brand hex with WCAG AA pass/fail flags on white (`#FFFFFF`) and dark (`#0F172A`) surfaces |

## Quick Start
```bash
git clone https://github.com/OnTechnologyCo/wcag-a11y-design-mcp.git
cd wcag-a11y-design-mcp
node test_mcp.mjs   # Runs 3/3 stdio MCP JSON-RPC E2E tests
```

## Claude Desktop / Cursor Config
```json
{
  "mcpServers": {
    "wcag-a11y-design": {
      "command": "node",
      "args": ["/absolute/path/to/wcag-a11y-design-mcp/src/server.js"]
    }
  }
}
```

## Related Offline MCP Servers
- **Technical SEO & GEO Audit MCP:** [seo-geo-audit-mcp](https://github.com/OnTechnologyCo/seo-geo-audit-mcp)
- **DevSecOps & IaC Audit MCP:** [devsecops-audit-mcp](https://github.com/OnTechnologyCo/devsecops-audit-mcp)
- **B2B Contract & SLA Guard MCP:** [contract-sla-guard-mcp](https://github.com/OnTechnologyCo/contract-sla-guard-mcp)

## License
MIT © OnTechnologyCo
