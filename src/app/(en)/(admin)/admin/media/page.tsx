import { Clapperboard, Images } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import {
  getEditorBackgroundService,
  getMediaService,
  MediaLibrary,
} from "@/features/media";

const VIEWS = [
  { label: "Uploads", href: "/admin/media", icon: Images, covers: false },
  {
    label: "Covers",
    href: "/admin/media?show=covers",
    icon: Clapperboard,
    covers: true,
  },
];

/** The owner's uploads first; life list covers on request (FR-ADMIN-35). */
export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string | string[] }>;
}) {
  const session = await requireOwner();
  const showCovers = (await searchParams).show === "covers";
  const [items, backgroundIds] = await Promise.all([
    getMediaService().then((service) =>
      service.list(session, showCovers ? "COVER" : "UPLOAD"),
    ),
    getEditorBackgroundService().then((service) =>
      service.listMediaIdsInUse(session),
    ),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Media</h1>
      <nav aria-label="Kind of image" className="mt-6 flex gap-2">
        {VIEWS.map(({ label, href, icon: Icon, covers }) => (
          <Link
            aria-current={covers === showCovers ? "page" : undefined}
            className={buttonVariants({
              variant: covers === showCovers ? "secondary" : "ghost",
              size: "sm",
            })}
            href={href}
            key={href}
          >
            <Icon aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        {/* An open image of one view must not stay open in the other. */}
        <MediaLibrary
          backgroundMediaIds={[...backgroundIds]}
          items={items}
          key={showCovers ? "covers" : "uploads"}
        />
      </div>
    </div>
  );
}
