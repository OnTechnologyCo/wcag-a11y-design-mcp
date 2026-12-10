#!/usr/bin/env node
import readline from 'node:readline';
import {
  checkWcagContrast,
  auditHtmlAccessibility,
  auditCssA11yAndTokens,
  validateDesignTokensW3c,
  generateAccessiblePalette
} from './a11y.js';

const SERVER_INFO = {
  name: 'wcag-a11y-design-mcp',
  version: '1.0.0'
};

const TOOL_DEFINITIONS = [
  {
    name: 'check_wcag_contrast',
    description: '100% offline exact WCAG 2.2 contrast ratio calculator (AA/AAA Normal & Large text) + compliant foreground suggestion.',
    inputSchema: {
      type: 'object',
      properties: {
        foregroundHex: { type: 'string', description: 'Foreground hex color (e.g., #2563EB).' },
        backgroundHex: { type: 'string', description: 'Background hex color (e.g., #FFFFFF).', default: '#FFFFFF' }
      },
      required: ['foregroundHex']
    }
  },
  {
    name: 'audit_html_accessibility',
    description: '100% offline HTML/JSX accessibility & ARIA auditor (alt text, icon buttons, positive tabindex, clickable divs, landmarks, heading hierarchy).',
    inputSchema: {
      type: 'object',
      properties: { html: { type: 'string', description: 'Raw HTML or JSX snippet.' } },
      required: ['html']
    }
  },
  {
    name: 'audit_css_a11y_and_tokens',
    description: '100% offline CSS accessibility auditor (focus-visible, prefers-reduced-motion, sub-12px fonts, !important overuse, custom property count).',
    inputSchema: {
      type: 'object',
      properties: { css: { type: 'string', description: 'Raw CSS stylesheet text.' } },
      required: ['css']
    }
  },
  {
    name: 'validate_design_tokens_w3c',
    description: 'Validate W3C Design Tokens JSON ($value/$type) offline and export ready-to-paste CSS :root custom properties.',
    inputSchema: {
      type: 'object',
      properties: { tokensJson: { type: 'string', description: 'W3C Design Tokens JSON string.' } },
      required: ['tokensJson']
    }
  },
  {
    name: 'generate_accessible_palette',
    description: 'Generate a 50-950 tint/shade color scale from a brand hex color with WCAG 2.2 AA contrast flags on white & dark surfaces.',
    inputSchema: {
      type: 'object',
      properties: { brandHex: { type: 'string', description: 'Brand hex color (e.g., #2563EB).', default: '#2563EB' } },
      required: ['brandHex']
    }
  }
];

function executeTool(name, args = {}) {
  if (name === 'check_wcag_contrast') return checkWcagContrast(args.foregroundHex, args.backgroundHex);
  if (name === 'audit_html_accessibility') return auditHtmlAccessibility(args.html);
  if (name === 'audit_css_a11y_and_tokens') return auditCssA11yAndTokens(args.css);
  if (name === 'validate_design_tokens_w3c') return validateDesignTokensW3c(args.tokensJson);
  if (name === 'generate_accessible_palette') return generateAccessiblePalette(args.brandHex);
  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleRequest(req) {
  const { id, method, params } = req;
  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: SERVER_INFO }
    });
  }
  if (method === 'notifications/initialized') return;
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOL_DEFINITIONS } });
  if (method === 'tools/call') {
    try {
      const data = executeTool(params?.name, params?.arguments || {});
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] } });
    } catch (err) {
      return send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: String(err?.message || err) }] } });
    }
  }
  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch (err) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err?.message || String(err)}` } });
  }
});
