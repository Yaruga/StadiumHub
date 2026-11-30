
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  {
    label: "Panel główny",
    href: "/",
  },
  {
    label: "Mecze",
    href: "/matches",
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="stadium-sidebar">
      <Link href="/" className="stadium-brand">
        Stadium<span>Hub</span>
      </Link>

      <p className="sidebar-description">
        Panel zarządzania
      </p>

      <div className="sidebar-label">
        MENU GŁÓWNE
      </div>

      <nav
        className="nav flex-column sidebar-nav"
        aria-label="Menu główne"
      >
        {navigation.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href ||
                pathname?.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${
                isActive ? "active" : ""
              }`}
              aria-current={
                pathname === item.href
                  ? "page"
                  : isActive
                    ? "location"
                    : undefined
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        StadiumHub
        <br />
        System zarządzania biletami
      </div>
    </aside>
  );
}
