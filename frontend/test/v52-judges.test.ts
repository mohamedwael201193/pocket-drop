import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { V52LiveView } from '../src/components/V52Live';
import { v52Of } from '../src/lib/v52';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const v = v52Of({ label: 'LIVE', escrow: { links: { funded: '23.21', paidToRecipients: '8.1', heldNow: '5.38', reconciles: true }, pools: { paidToClaimers: '16.11' } }, outsideLinkClaims: { count: 4 }, qorexAppClaims: { count: 1 }, postQuantum: { onChainChecksPassed: 70 } });

describe('/judges v5.2 live panel', () => {
  it('shows every summary number with its source', () => {
    const h = renderToString(createElement(V52LiveView, { v }));
    for (const s of ['5.38', '8.1', '16.11', '>4<', '>1<', '>70<', 'equals funded', '/api/stats']) expect(h).toContain(s);
  });
  it('waits instead of showing zeros when the summary is not there', () => {
    const h = renderToString(createElement(V52LiveView, { v: null }));
    expect(h).toContain('v52-panel-wait');
    expect(h).not.toContain('v52-panel"');
  });
  it('is on the judges page, right after the ops status', () => {
    const src = readFileSync(resolve(__dirname, '../src/pages/JudgesPage.tsx'), 'utf8');
    expect(src).toMatch(/<OpsStatus h=\{h\} \/>\n\s*<V52Live \/>/);
  });
});
