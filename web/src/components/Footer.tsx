import { BRAND } from "../config/brand";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-900 bg-[#050505]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:px-6">
        <span>{BRAND.name}</span>
        <div className="flex items-center gap-4">
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-zinc-300"
          >
            API Docs
          </a>
        </div>
      </div>
    </footer>
  );
}
