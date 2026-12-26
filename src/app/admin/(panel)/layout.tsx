import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { RiExternalLinkLine, RiLogoutBoxRLine } from "react-icons/ri";
import { AdminNav } from "@/components/admin/AdminNav";
import { UploadModeProvider } from "@/components/admin/UploadModeProvider";
import { requireAdmin } from "@/lib/admin-session";
import { getPortfolioForAdmin } from "@/lib/content";
import { getUploadMode } from "@/lib/upload-mode";
import { logout } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const { data } = await getPortfolioForAdmin();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="relative flex flex-col border-line p-4 max-lg:pb-0 lg:gap-8 lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:p-5">
        <div
          aria-hidden
          className="halftone absolute inset-x-0 bottom-0 hidden h-1/2 opacity-30 [mask-image:linear-gradient(transparent,#000)] lg:block"
        />
        <div className="relative flex items-center justify-between gap-3">
          <Link href="/admin" className="flex min-w-0 items-center gap-3">
            <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-accent">
              <Image src={data.about.avatar} alt="" fill unoptimized sizes="44px" className="translate-y-0.5 object-cover object-top" />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-[18px] font-bold">Workshop</span>
              <span className="truncate text-[14px] text-faint">{data.about.name}</span>
            </span>
          </Link>
          <div className="flex gap-2 lg:hidden">
            <a href="/" target="_blank" rel="noreferrer" aria-label="Open the site" className="key small square">
              <RiExternalLinkLine aria-hidden className="size-4" />
            </a>
            <form action={logout}>
              <button type="submit" aria-label="Sign out" className="key small square">
                <RiLogoutBoxRLine aria-hidden className="size-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="lg:relative">
          <AdminNav />
        </div>

        <div className="relative mt-auto hidden flex-col gap-2 lg:flex">
          <a href="/" target="_blank" rel="noreferrer" className="key small">
            <RiExternalLinkLine aria-hidden className="size-4" /> Open the site
          </a>
          <form action={logout}>
            <button type="submit" className="key small w-full">
              <RiLogoutBoxRLine aria-hidden className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1320px] p-4 pb-28 pt-6 sm:p-6 sm:pb-28 lg:p-9">
        <UploadModeProvider mode={getUploadMode()}>{children}</UploadModeProvider>
      </main>
    </div>
  );
}
