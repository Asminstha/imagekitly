import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { FOOTER_LINKS, NAV, SITE } from "../config/site";
import { useTheme } from "../hooks/useTheme";
import { cx } from "./ui";
import { GoToTop } from "./GoToTop";
import { Menu, Monitor, Moon, Sun, X, Lock } from "./icons";

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 font-extrabold tracking-tight",
        className,
      )}
    >
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8"
          fill="rgb(var(--ik-ink))"
        />
        <path
          d="M7 12V7h5M25 12V7h-5M7 20v5h5M25 20v5h-5"
          stroke="rgb(var(--ik-accent))"
          strokeWidth="2.6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="3.6" fill="rgb(var(--ik-accent))" />
      </svg>
      <span className="text-[19px]">
        Image<span className="text-accent-deep">Kitly</span>
      </span>
    </span>
  );
}

function ThemeSwitcher() {
  const { choice, cycle, resolved } = useTheme();
  const Icon = choice === "system" ? Monitor : resolved === "dark" ? Moon : Sun;
  const next =
    choice === "light" ? "dark" : choice === "dark" ? "system" : "light";
  return (
    <button
      type="button"
      onClick={cycle}
      className="grid h-11 w-11 place-items-center rounded-lg border border-line bg-surface hover:border-ink/40"
      aria-label={`Theme: ${choice}. Switch to ${next}`}
      title={`Theme: ${choice}`}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cx(
      "rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors",
      isActive
        ? "bg-ink text-bg"
        : "text-ink/80 hover:bg-surface2 hover:text-ink",
    );
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      <div className="container-ik flex h-16 items-center justify-between gap-3">
        <Link to="/" aria-label={`${SITE.name} home`} className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={linkCls}
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-lg border border-line bg-surface xl:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>
      </div>
      {open ? (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="border-t border-line bg-bg xl:hidden"
        >
          <div className="container-ik grid grid-cols-2 gap-1 py-3 sm:grid-cols-3">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  cx(linkCls({ isActive }), "min-h-[44px] flex items-center")
                }
              >
                {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-surface2/50">
      <div className="container-ik grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm leading-6 text-muted">
            {SITE.tagline}. Convert, compress, resize and edit images privately
            in your browser.
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Lock className="h-3.5 w-3.5" aria-hidden /> Images are processed on
            your device and not uploaded.
          </p>
        </div>
        {FOOTER_LINKS.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2 className="label-mono mb-3 !tracking-[0.14em]">{g.title}</h2>
            <ul className="space-y-1">
              {g.links.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="inline-flex min-h-[32px] items-center text-sm text-ink/80 hover:text-accent-deep hover:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line py-4">
        <div className="container-ik flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            © {new Date().getFullYear()} {SITE.name}. All rights reserved. •
            Built by{" "}
            <a
              href="https://asminstha.com.np/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline hover:text-foreground transition-colors"
            >
            Asmin Shrestha
            </a>
          </span>
          <span>
            Results depend on each image; sizes shown are measured from the
            actual output.
          </span>
        </div>
      </div>
    </footer>
  );
}

// The assistant is loaded after the page is idle so it never delays the first render.
const Assistant = lazy(() => import("./Assistant"));
function DeferredAssistant() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  return ready ? (
    <Suspense fallback={null}>
      <Assistant />
    </Suspense>
  ) : null;
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only-focusable fixed left-3 top-3 z-50 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-bg"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <GoToTop />
      <DeferredAssistant />
    </div>
  );
}
