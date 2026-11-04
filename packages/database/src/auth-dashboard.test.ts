import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { DashboardLayout } from '../../../apps/web/components/layout/dashboard-layout';
import { useToast } from '../../../apps/web/components/ui/toast';

const webRequire = createRequire(resolve(__dirname, '../../../apps/web/package.json'));
const { createElement } = webRequire('react');
const { renderToString } = webRequire('react-dom/server');

vi.mock('@/components/layout/sidebar', () => ({
  Sidebar: () => null, MobileSidebar: () => null, MobileHeader: () => null,
}));
vi.mock('@/components/layout/user-avatar', () => ({
  DashboardHeader: () => {
    useToast();
    return createElement('header', null, 'Header toast consumer');
  },
}));

describe('dashboard toast boundary', () => {
  it('provides toast context to the header as well as page content', () => {
    function PageContent() {
      useToast();
      return createElement('section', null, 'Page toast consumer');
    }
    const html = renderToString(createElement(DashboardLayout, {
      userRole: 'OPERATOR', children: createElement(PageContent),
    }));
    expect(html).toContain('Header toast consumer');
    expect(html).toContain('Page toast consumer');
  });
});
