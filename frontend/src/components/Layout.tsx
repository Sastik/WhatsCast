import { NavLink, Outlet } from "react-router-dom";
import {
  Key,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Megaphone,
  Phone,
  Users,
} from "lucide-react";
import clsx from "clsx";
import Logo from "./Logo";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/connect", icon: Phone, label: "Connect" },
  { to: "/contacts", icon: Users, label: "Contacts" },
  { to: "/campaigns", icon: Megaphone, label: "Campaigns" },
  { to: "/chats", icon: MessageSquare, label: "Chats" },
  { to: "/settings", icon: Key, label: "API Integration" },
];

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen app-gradient-bg">
      <aside className="relative z-10 w-56 flex flex-col border-r border-white/50 bg-white/70 backdrop-blur-md shrink-0">
        <div className="px-4 py-3 border-b border-surface-border/60">
          <Logo />
        </div>

        <nav className="flex-1 p-2 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                clsx(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors",
                  isActive
                    ? "bg-brand-50 text-brand-700 border border-brand-100/80"
                    : "text-ink-muted hover:bg-white/80 hover:text-ink"
                )
              }
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-surface-border/60">
          <div className="px-2.5 py-1.5 mb-1.5 rounded-lg bg-surface-muted/80">
            <p className="text-xs font-medium text-ink truncate">{user?.full_name || "User"}</p>
            <p className="text-[10px] text-ink-subtle truncate">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-ink-subtle hover:text-ink hover:bg-white/60 rounded-lg w-full transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="relative z-10 flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
