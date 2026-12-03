import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  const base = baseOptions();
  // The sidebar's Introduction already opens /docs, so the shared Docs link would list it twice here.
  const links = base.links?.filter((link) => !('url' in link && link.url === '/docs'));
  // Sidebar links fetch on click, so first load does not prefetch every docs page.
  return (
    <DocsLayout tree={source.getPageTree()} {...base} links={links} sidebar={{ prefetch: false }}>
      {/* DocsPage renders the page's <main> (fumadocs-ui 16); a wrapper <main> here would nest a second one (backlog item 109). */}
      {children}
    </DocsLayout>
  );
}
