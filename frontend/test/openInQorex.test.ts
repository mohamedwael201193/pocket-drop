import { afterEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OpenInQorex } from '../src/components/openInQorex';

const g = globalThis as unknown as { window?: unknown };
afterEach(() => { delete g.window; });

describe('Open in QoreX', () => {
  it('says testnet next to the button and how to switch QoreX first (QoreX docs: a dApp cannot switch the network)', () => {
    g.window = { location: { href: 'https://pocket-drop.vercel.app/receive' } };
    const html = renderToStaticMarkup(createElement(OpenInQorex, {}));
    expect(html).toContain('open-in-qorex-testnet');
    expect(html).toContain('>Testnet<');
    expect(html).toContain('Use testnet (developers)');
    expect(html).toContain('https://link.qore.network/browse?url=');
  });
  it('is hidden inside QoreX', () => {
    g.window = { location: { href: 'https://pocket-drop.vercel.app/receive' }, qorex: {} };
    expect(renderToStaticMarkup(createElement(OpenInQorex, {}))).toBe('');
  });
});
