/** Re-mounts on every navigation: a short fade-in, opacity only (no transform, so fixed dialogs are unaffected). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
