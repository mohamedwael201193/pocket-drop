import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LiveCtx, SNAPSHOT, derive, mergeLive, v52Of } from '../src/landing/live';
import { LiveStrip } from '../src/landing/sections/LiveStrip';

const summary = {
  label: 'LIVE',
  escrow: { links: { funded: '23.21', paidToRecipients: '8.1', heldNow: '5.38', reconciles: true }, pools: { paidToClaimers: '16.11' } },
  outsideLinkClaims: { count: 4 }, qorexAppClaims: { count: 1 }, postQuantum: { onChainChecksPassed: 70 },
};

describe('v5.2 summary on the landing', () => {
  it('reads the /api/stats summary field by field', () => {
    expect(v52Of(summary)).toEqual({ linksFunded: '23.21', linksPaid: '8.1', heldNow: '5.38', reconciles: true, outsideClaims: 4, qorexClaims: 1, pqChecks: 70, poolPaid: '16.11' });
    expect(v52Of(undefined)).toBeNull();
    expect(v52Of({ label: 'LIVE' })).toBeNull();
    expect(v52Of({ ...summary, label: 'RECORDED' })).toBeNull();
  });
  it('keeps the last summary while /api/stats has not answered yet', () => {
    const withS = derive({ ok: true }, { summary }, {}, 'live', 't');
    expect(withS.v52?.heldNow).toBe('5.38');
    expect(mergeLive(withS, { ok: true }, {}, null).v52?.heldNow).toBe('5.38');
  });
  it('renders the escrow row only when the summary is there', () => {
    const html = (v: typeof SNAPSHOT) => renderToString(createElement(MemoryRouter, null, createElement(LiveCtx.Provider, { value: v }, createElement(LiveStrip))));
    expect(html({ ...SNAPSHOT, v52: null })).not.toContain('v52-live');
    const h = html({ ...SNAPSHOT, v52: v52Of(summary) });
    expect(h).toContain('5.38 QOR');
    expect(h).toContain('matches its events');
    expect(h).toContain('inside the QoreX app');
    expect(h).toContain('/api/stats');
  });
});
