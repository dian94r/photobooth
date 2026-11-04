import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Sidebar, MobileHeader, MobileSidebar } from '../../../apps/web/components/layout/sidebar';
import config from '../../../apps/web/tailwind.config';

const webRequire = createRequire(resolve(__dirname, '../../../apps/web/package.json'));
const { createElement } = webRequire('react');
const { renderToStaticMarkup } = webRequire('react-dom/server');
const { PathnameContext } = webRequire('next/dist/shared/lib/hooks-client-context.shared-runtime');
const { AppRouterContext } = webRequire('next/dist/shared/lib/app-router-context.shared-runtime');

function render(component: unknown, props: Record<string, unknown>) {
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} },
    createElement(PathnameContext.Provider, { value: '/dashboard/orders' }, createElement(component, props))));
}

describe('responsive sidebar structure', () => {
  it('registers opaque elevated and muted surfaces instead of silently dropping their utilities', () => {
    expect(config.theme?.extend?.colors?.surface).toEqual({
      DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
      elevated: 'rgb(var(--surface-elevated) / <alpha-value>)',
      muted: 'rgb(var(--surface-muted) / <alpha-value>)',
    });
  });

  it('gives the desktop navigation its own bounded scroll area and current route', () => {
    const html = render(Sidebar, { userRole: 'TENANT_ADMIN' });
    expect(html).toContain('h-dvh');
    expect(html).toContain('bg-surface-elevated');
    expect(html).toContain('min-h-0 flex-1');
    expect(html).toContain('overflow-y-auto');
    expect(html).toContain('aria-current="page"');
  });

  it('exposes a labelled modal drawer with bounded width, solid surface and scrollable navigation', () => {
    const html = render(MobileSidebar, { userRole: 'TENANT_ADMIN', open: true, onClose() {} });
    expect(html).toContain('id="dashboard-mobile-navigation"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('bg-surface-elevated');
    expect(html).toContain('flex-col');
    expect(html).toContain('max-w-[calc(100vw-3rem)]');
    expect(html).toContain('overflow-y-auto');
  });

  it('ties the menu button to the drawer and reports expanded state', () => {
    const html = render(MobileHeader, { userRole: 'OPERATOR', open: true, onMenuClick() {} });
    expect(html).toContain('aria-controls="dashboard-mobile-navigation"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('type="button"');
  });

  it('retains role filtering in the mobile navigation', () => {
    const html = render(MobileSidebar, { userRole: 'OPERATOR', open: true, onClose() {} });
    expect(html).toContain('href="/dashboard/sessions"');
    expect(html).not.toContain('href="/dashboard/operators"');
    expect(html).not.toContain('href="/dashboard/orders"');
  });
});
