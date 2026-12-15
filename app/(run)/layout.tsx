// Full-screen flows (the run-stack mode) have no tab bar.
export default function RunLayout({ children }: { children: React.ReactNode }) {
  return <div className="screen">{children}</div>;
}
