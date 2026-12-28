"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  personalNavigation,
  personalSections,
  type PersonalLocale,
  type PersonalSection,
} from "@/config/navigation";

/** `/life/movies` stands for all of `/life`, an entry included. */
function isInside(pathname: string, section: PersonalSection): boolean {
  const root = `/${personalSections[section].path.split("/")[1]}`;
  // The notice covers all three sections and belongs to none.
  if (pathname === "/blog/privacy") return false;

  return pathname === root || pathname.startsWith(`${root}/`);
}

/** Links between the parts of the personal site (FR-SITE-06). */
export function PersonalNav({
  locale,
  hasLife,
}: {
  /** The language of the page. */
  locale: PersonalLocale;
  /** False while the life list is empty: its link would lead nowhere. */
  hasLife: boolean;
}) {
  const pathname = usePathname();
  const { label, sections } = personalNavigation[locale];

  return (
    <nav aria-label={label}>
      <ul className="site-head__nav">
        {(Object.keys(sections) as PersonalSection[])
          .filter((section) => section !== "life" || hasLife)
          .map((section) => {
            const target = personalSections[section];

            return (
              <li key={section}>
                <Link
                  aria-current={
                    pathname === target.path
                      ? "page"
                      : isInside(pathname, section)
                        ? "true"
                        : undefined
                  }
                  href={target.path}
                  hrefLang={
                    target.locale === locale ? undefined : target.locale
                  }
                >
                  {sections[section]}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
