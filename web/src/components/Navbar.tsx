import { Link, useNavigate } from "react-router-dom";
import { Upload, LogOut, User as UserIcon } from "lucide-react";
import { BRAND } from "../config/brand";
import { useAuth } from "../context/AuthContext";
import { getAvatarUrl } from "../lib/api";
import { SableLogo } from "./SableLogo";

export function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const avatar = getAvatarUrl(user?.photoUrl);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#050505]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <SableLogo className="h-8 w-8 transition group-hover:scale-105" />
          <span className="text-base font-semibold tracking-[0.22em] text-white">
            {BRAND.wordmark}
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <Link
                to="/upload"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-sm font-medium text-[#050505] transition hover:bg-zinc-200"
              >
                <Upload className="h-4 w-4" />
                Upload
              </Link>

              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-sm text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-900"
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt={user.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-zinc-400" />
                )}
                <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
              </Link>

              <button
                onClick={() => {
                  signOut();
                  navigate("/");
                }}
                title="Sign out"
                className="inline-flex items-center justify-center rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-900 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-lg bg-white px-3.5 py-1.5 text-sm font-medium text-[#050505] transition hover:bg-zinc-200"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
