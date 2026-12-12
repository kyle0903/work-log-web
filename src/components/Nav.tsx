"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Nav.module.css";

const LINKS = [
  { href: "/today", label: "今日" },
  { href: "/reports", label: "報表" },
  { href: "/resume", label: "履歷" },
  { href: "/profile", label: "個人資料" },
  { href: "/manage", label: "管理" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className={styles.nav}>
      <div className={styles.inner}>
        <Link href="/today" className={styles.brand}>履歷日誌</Link>
        <div className={styles.links}>
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={path.startsWith(l.href) ? `${styles.link} ${styles.active}` : styles.link}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <form action="/auth/signout" method="post">
          <button className="btn btn-ghost" type="submit">登出</button>
        </form>
      </div>
    </nav>
  );
}
