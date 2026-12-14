/**
 * Hash routing for the prototype. Hash (not history) keeps deep links working
 * on any static host without a catch-all rewrite, and keeps the deployed
 * SvelteKit app's own routes untouched.
 */
import { useEffect, useState } from 'react';

export type Route = 'registry' | 'notices' | 'dispatch' | 'admin';

const ROUTES: readonly string[] = ['registry', 'notices', 'dispatch', 'admin'];

export function routeFromHash(hash: string): Route {
  const first = hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return ROUTES.includes(first) ? (first as Route) : 'registry';
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const ROUTE_HREF: Record<Route, string> = {
  registry: '#/registry',
  notices: '#/notices',
  dispatch: '#/dispatch',
  admin: '#/admin',
};
