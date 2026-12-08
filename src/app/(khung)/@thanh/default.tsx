/**
 * An empty bar beside the sidebar button, for every page in the frame that
 * puts nothing there.
 *
 * A slot keeps its last page through a client-side navigation to a route it
 * has no page for, so each page in the frame outside Từ vựng has a page here
 * that re-exports this one; without it the Từ vựng trail would stay on screen
 * after leaving Từ vựng. Add one beside any new page in (khung). On a full
 * load Next.js falls back to this file by itself.
 */
export default function NoBar() {
  return null;
}
