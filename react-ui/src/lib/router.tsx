/**
 * History-based routing.
 *
 * Real paths (`/`, `/notice`, `/dispatch`, `/admin`) with state in the query
 * string, matching the live app's canonical URL behaviour so registry deep
 * links (`/?q=ramesh&cat=BPharm`) survive a cutover unchanged.
 *
 * `useSyncExternalStore` keeps every subscriber in step with `popstate`, so
 * back/forward restores the exact view (including filters) rather than a bare
 * route.
 */
import { useCallback, useSyncExternalStore, type AnchorHTMLAttributes } from 'react';

export type Route = 'registry' | 'notices' | 'dispatch' | 'admin' | 'login';

export const ROUTE_HREF: Record<Route, string> = {
  registry: '/',
  notices: '/notice',
  dispatch: '/dispatch',
  admin: '/admin',
  login: '/login',
};

const PATH_TO_ROUTE: Record<string, Route> = {
  '/': 'registry',
  '/notice': 'notices',
  '/dispatch': 'dispatch',
  '/admin': 'admin',
  '/login': 'login',
};

/** Unknown paths fall back to the registry, as the live app's catch-all does. */
export function routeFromPath(pathname: string): Route {
  const normalised = pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_ROUTE[normalised] ?? 'registry';
}

export interface Location {
  pathname: string;
  search: string;
}

/**
 * `useSyncExternalStore` calls the snapshot on every render and bails out only
 * when it is referentially equal, so the object is cached and replaced only
 * when the address actually changed.
 */
let cachedLocation: Location = { pathname: '/', search: '' };

function readLocation(): Location {
  const pathname = window.location.pathname;
  const search = window.location.search;
  if (cachedLocation.pathname !== pathname || cachedLocation.search !== search) {
    cachedLocation = { pathname, search };
  }
  return cachedLocation;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

/** Current location; re-renders on back/forward. */
export function useLocation(): Location {
  return useSyncExternalStore(subscribe, readLocation, readLocation);
}

export function useRoute(): Route {
  return routeFromPath(useLocation().pathname);
}

/** Query params of the current URL. */
export function useSearchParams(): URLSearchParams {
  return new URLSearchParams(useLocation().search);
}

/**
 * Push (or replace) a new URL.
 *
 * `replace` is used for typing in the search box: canonicalising every
 * keystroke into history would make the Back button walk over individual
 * characters.
 */
export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const url = new URL(to, window.location.origin);
  const next = url.pathname + url.search;
  if (next === window.location.pathname + window.location.search) return;
  if (options.replace) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Same as `/notice` on the notices page; used to build canonical filter URLs. */
export function hrefFor(route: Route, params?: URLSearchParams): string {
  const query = params?.toString();
  return query ? `${ROUTE_HREF[route]}?${query}` : ROUTE_HREF[route];
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * An anchor that behaves like a link (middle-click, copy address, open in a new
 * tab all still work) but routes in-app for a plain left click.
 */
export function Link({ href, onClick, ...rest }: LinkProps) {
  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // Leave external links and downloads to the browser.
      const url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return;
      if (rest.target && rest.target !== '_self') return;
      event.preventDefault();
      navigate(url.pathname + url.search);
    },
    [href, onClick, rest.target],
  );

  return <a href={href} onClick={handleClick} {...rest} />;
}
