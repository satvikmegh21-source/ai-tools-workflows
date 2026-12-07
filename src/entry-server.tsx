import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import type { InitialRouteData } from '@shared/seo';
import { AppProviders, AppShell } from './App';

export function render(url: string, initialData: InitialRouteData): string {
  return renderToString(
    <AppProviders>
      <StaticRouter location={url}>
        <AppShell initialData={initialData} />
      </StaticRouter>
    </AppProviders>,
  );
}
