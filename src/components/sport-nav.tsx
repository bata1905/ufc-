"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
const LINKS: { href: string; label: string; match: (path: string) => boolean }[] = [
  { href: "/", label: "Brans sec", match: (path) => path === "/" },
  { href: "/ufc", label: "UFC / MMA", match: (path) => path === "/ufc" || path.startsWith("/ufc/") },
  { href: "/nba", label: "NBA", match: (path) => path === "/nba" || path.startsWith("/nba/") },
];

export default function SportNav() {
  const pathname = usePathname();

  return (
    <nav
      className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 p-2"
      aria-label="Spor bransi"
    >
      {LINKS.map(({ href, label, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-zinc-300 hover:bg-zinc-800 hover:text-white"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
