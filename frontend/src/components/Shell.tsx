import { useEffect, useState } from "react";
import { NavLink, useLocation, Outlet } from "react-router-dom";
import {
  ChevronRight,
  Code2,
  Compass,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Settings,
  Menu,
} from "lucide-react";
import { api, send } from "../api";
import { useApp } from "../context";

import { Logo, Avatar, Login } from "../components/ui";
export function Shell() {
  const { user, loading, notify, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  const nav = [
    { to: "/dashboard", icon: LayoutDashboard, label: "Overview" },
    {
      to: user ? `/u/${user.username}` : "/dashboard",
      icon: Code2,
      label: "My profile",
    },
    { to: "/repositories", icon: FolderGit2, label: "Repositories" },
    { to: "/discover", icon: Compass, label: "Discover developers" },
  ];
  return (
    <div className="app-shell">
      <aside className={open ? "sidebar open" : "sidebar"}>
        <Logo />
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav>
          {nav.map((n) => (
            <NavLink key={n.label} to={n.to} onClick={() => setOpen(false)}>
              <n.icon size={19} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/settings">
            <Settings size={18} /> Settings & privacy
          </NavLink>
          {user ? (
            <>
              <div className="sidebar-user">
                <Avatar user={user} />
                <div>
                  <strong>{user.displayName}</strong>
                  <span>@{user.username}</span>
                </div>
                <button
                  className="logout-button"
                  title="Log out"
                  aria-label="Log out"
                  onClick={async () => {
                    try {
                      await api("/auth/logout", send("POST"));
                      await refresh();
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  <LogOut size={17} />
                </button>
              </div>
            </>
          ) : (
            <Login label="Sign in with GitHub" className="secondary small" />
          )}
        </div>
      </aside>
      {open && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="main-panel">
        <header className="app-header">
          <div>
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb">
              Workspace <ChevronRight size={14} />{" "}
              <strong>
                {location.pathname === "/discover"
                  ? "Discover"
                  : location.pathname === "/repositories"
                    ? "Repositories"
                    : location.pathname === "/settings"
                      ? "Settings"
                      : location.pathname.startsWith("/u/")
                        ? "Developer profile"
                        : location.pathname === "/onboarding"
                          ? "Welcome to CodeCred"
                          : "Overview"}
              </strong>
            </span>
          </div>
          <div className="header-right">
            {user && <Avatar user={user} size={32} />}
          </div>
        </header>
        <main className="app-content">
          {loading ? (
            <div className="skeleton">
              <div />
              <div />
              <div />
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
