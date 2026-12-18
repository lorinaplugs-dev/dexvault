"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { WalletButton } from "./WalletButton";

const NAV = [
  { href: "/", label: "Explore" },
  { href: "/create", label: "Create Campaign" },
  { href: "/dashboard", label: "My Activity" },
];

export function Header() {
  const pathname = usePathname() || "/";
  const [menu, setMenu] = useState(false);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" || pathname.startsWith("/campaign") : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#05070d]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden md:flex items-center gap-1">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  isActive(n.href) ? "bg-white/[0.06] text-emerald-300" : "text-white/60 hover:text-white"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-cyan-400/5 px-2.5 py-1 text-[11px] font-mono text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> DEMO · DEVNET-READY
          </span>
          <WalletButton />
          <button
            className="md:hidden btn-ghost h-10 w-10 rounded-lg grid place-items-center"
            onClick={() => setMenu((m) => !m)}
            aria-label="Toggle menu"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {menu && (
        <nav className="md:hidden border-t border-white/[0.06] px-4 py-2 flex flex-col">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMenu(false)}
              className={`rounded-lg px-3 py-2.5 text-sm ${isActive(n.href) ? "text-emerald-300 bg-white/[0.05]" : "text-white/70"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
