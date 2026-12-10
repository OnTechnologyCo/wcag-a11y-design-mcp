function parseHex(hex) {
  let s = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(s)) throw new Error(`Invalid hex color: ${hex}`);
  return {
    r: parseInt(s.slice(0, 2), 16),
    g: parseInt(s.slice(2, 4), 16),
    b: parseInt(s.slice(4, 6), 16),
    hex: `#${s.toUpperCase()}`
  };
}

function toHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

function relativeLuminance({ r, g, b }) {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function checkWcagContrast(foregroundHex = '#000000', backgroundHex = '#FFFFFF') {
  const fg = parseHex(foregroundHex);
  const bg = parseHex(backgroundHex);
  const ratio = Math.round(contrastRatio(fg, bg) * 100) / 100;
  const bgLum = relativeLuminance(bg);
  const suggestedForeground = bgLum > 0.179 ? '#111827' : '#F8FAFC';

  return {
    foreground: fg.hex,
    background: bg.hex,
    contrastRatio: ratio,
    aaNormalText: ratio >= 4.5,
    aaLargeText: ratio >= 3.0,
    aaaNormalText: ratio >= 7.0,
    aaaLargeText: ratio >= 4.5,
    suggestedCompliantForeground: ratio >= 4.5 ? fg.hex : suggestedForeground
  };
}

export function auditHtmlAccessibility(html = '') {
  const s = String(html || '');
  const findings = [];
  let penalty = 0;
  const add = (id, severity, title, fix, pts) => {
    findings.push({ ruleId: id, severity, title, fix });
    penalty += pts;
  };

  const imgs = s.match(/<img\b[^>]*>/gi) || [];
  const missingAlt = imgs.filter((t) => !/\balt\s*=/i.test(t)).length;
  if (missingAlt > 0) add('A11Y-001', 'HIGH', `${missingAlt} <img> element(s) missing alt attribute`, 'Add descriptive alt text or alt="" for purely decorative images.', 18);

  const buttons = s.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi) || [];
  const unlabeledBtns = buttons.filter((b) => {
    const inner = b.replace(/<[^>]+>/g, '').trim();
    return !inner && !/aria-label|aria-labelledby|title=/i.test(b);
  }).length;
  if (unlabeledBtns > 0) add('A11Y-002', 'HIGH', `${unlabeledBtns} icon-only <button> missing accessible label`, 'Add aria-label="..." to every icon-only button.', 18);

  const positiveTab = (s.match(/tabindex=["']\s*[1-9]\d*\s*["']/gi) || []).length;
  if (positiveTab > 0) add('A11Y-003', 'MEDIUM', `${positiveTab} element(s) use positive tabindex > 0`, 'Use tabindex="0" or natural DOM order instead of positive tabindex.', 12);

  const clickableDivs = (s.match(/<(?:div|span)\b[^>]*onClick[^>]*>/gi) || [])
    .filter((d) => !/role=["']button["']/i.test(d) || !/tabindex/i.test(d)).length;
  if (clickableDivs > 0) add('A11Y-004', 'HIGH', `${clickableDivs} clickable <div>/<span> missing role="button" or keyboard tabindex`, 'Prefer native <button> or add role="button" and tabIndex={0}.', 16);

  if (/<body\b/i.test(s) && !/<main\b|role=["']main["']/i.test(s)) {
    add('A11Y-005', 'LOW', 'Missing <main> landmark region', 'Wrap primary page content inside <main>.', 6);
  }

  const headings = [...s.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  for (let i = 1; i < headings.length; i++) {
    if (headings[i] - headings[i - 1] > 1) {
      add('A11Y-006', 'MEDIUM', `Skipped heading level (h${headings[i - 1]} -> h${headings[i]})`, 'Do not skip heading levels for screen-reader navigation.', 10);
      break;
    }
  }

  const score = Math.max(0, 100 - penalty);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  return { score, grade, findingCount: findings.length, findings };
}

export function auditCssA11yAndTokens(css = '') {
  const s = String(css || '');
  const findings = [];
  if (/outline\s*:\s*(?:none|0)\b/i.test(s) && !/:focus-visible/i.test(s)) {
    findings.push({ ruleId: 'CSS-001', severity: 'HIGH', title: 'Focus outline removed without :focus-visible replacement', fix: 'Always preserve or style :focus-visible rings for keyboard users.' });
  }
  if (/@keyframes|animation\s*:|transition\s*:/i.test(s) && !/prefers-reduced-motion/i.test(s)) {
    findings.push({ ruleId: 'CSS-002', severity: 'MEDIUM', title: 'Animations/transitions present without prefers-reduced-motion query', fix: 'Add @media (prefers-reduced-motion: reduce) to respect motion sensitivity.' });
  }
  const tinyFonts = (s.match(/font-size\s*:\s*(?:[1-9]|10|11)px/gi) || []).length;
  if (tinyFonts > 0) {
    findings.push({ ruleId: 'CSS-003', severity: 'MEDIUM', title: `${tinyFonts} font-size declaration(s) below 12px`, fix: 'Use rem units and keep body text >= 14px-16px.' });
  }
  const importantCount = (s.match(/!important/gi) || []).length;
  if (importantCount >= 5) {
    findings.push({ ruleId: 'CSS-004', severity: 'LOW', title: `Excessive !important usage (${importantCount})`, fix: 'Refactor selector specificity using design tokens and layers.' });
  }
  const customPropsCount = (s.match(/--[a-z0-9-]+\s*:/gi) || []).length;
  return {
    customPropertiesCount: customPropsCount,
    findingCount: findings.length,
    findings
  };
}

export function validateDesignTokensW3c(rawJson = '') {
  let obj;
  try {
    obj = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  } catch (err) {
    return { valid: false, error: `Invalid JSON: ${err.message}`, tokenCount: 0, cssVariables: '' };
  }
  const flat = [];
  const issues = [];

  function walk(node, prefix = []) {
    if (!node || typeof node !== 'object') return;
    if ('$value' in node) {
      const name = prefix.join('-').replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();
      if (!node.$type) issues.push(`Token "${prefix.join('.')}" missing explicit $type`);
      flat.push({ path: prefix.join('.'), cssVar: `--${name}`, type: node.$type || 'unknown', value: node.$value });
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('$')) continue;
      walk(v, [...prefix, k]);
    }
  }
  walk(obj);

  const cssVariables = `:root {\n${flat.map((t) => `  ${t.cssVar}: ${t.value};`).join('\n')}\n}`;
  return {
    valid: flat.length > 0,
    tokenCount: flat.length,
    issues,
    tokens: flat,
    cssVariables
  };
}

export function generateAccessiblePalette(brandHex = '#2563EB') {
  const base = parseHex(brandHex);
  const white = { r: 255, g: 255, b: 255 };
  const dark = { r: 15, g: 23, b: 42 };
  const steps = [
    [50, 0.92, 'tint'], [100, 0.84, 'tint'], [200, 0.68, 'tint'], [300, 0.48, 'tint'], [400, 0.24, 'tint'],
    [500, 0, 'base'],
    [600, 0.16, 'shade'], [700, 0.34, 'shade'], [800, 0.52, 'shade'], [900, 0.68, 'shade'], [950, 0.82, 'shade']
  ];

  const mix = (c1, c2, t) => ({
    r: c1.r + (c2.r - c1.r) * t,
    g: c1.g + (c2.g - c1.g) * t,
    b: c1.b + (c2.b - c1.b) * t
  });

  const scale = steps.map(([step, amt, mode]) => {
    const rgb = mode === 'tint' ? mix(base, white, amt) : (mode === 'shade' ? mix(base, { r: 0, g: 0, b: 0 }, amt) : base);
    const hex = toHex(rgb);
    const onWhite = Math.round(contrastRatio(rgb, white) * 100) / 100;
    const onDark = Math.round(contrastRatio(rgb, dark) * 100) / 100;
    return { step, hex, contrastOnWhite: onWhite, aaOnWhite: onWhite >= 4.5, contrastOnDark: onDark, aaOnDark: onDark >= 4.5 };
  });

  return { brandHex: base.hex, scale };
}
