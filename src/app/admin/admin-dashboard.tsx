"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Bot,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Mail,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AccountActions } from "@/components/AccountActions";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/trpc/react";
import { useSession, signOut } from "@/lib/auth-client";
import styles from "./admin-dashboard.module.css";

function Status({
  connected,
  positive = "Connected",
  negative = "Disconnected",
}: {
  connected: boolean;
  positive?: string;
  negative?: string;
}) {
  return (
    <span className={`${styles.status} ${connected ? styles.connected : ""}`}>
      <span className={styles.statusDot} />
      {connected ? positive : negative}
    </span>
  );
}

const features = [
  { key: "gmail", label: "Gmail", icon: Mail },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
  { key: "assistant", label: "AI Agent", icon: Bot },
  { key: "workspace", label: "Workspace", icon: LayoutDashboard },
];

export default function AdminDashboard() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const overview = api.admin.overview.useQuery(undefined, { retry: false, enabled: !!session });
  const users = api.admin.users.useQuery({ search, page }, { retry: false, enabled: !!session });
  const stats = overview.data;
  const cards = [
    { label: "Registered users", value: stats?.total, icon: Users },
    { label: "Active users", value: stats?.active, icon: Activity },
    { label: "Gmail connected", value: stats?.gmail, icon: Mail },
    { label: "Calendar connected", value: stats?.calendar, icon: CalendarDays },
  ];
  const activity = features.map(feature => ({
    ...feature,
    count: stats?.usage.find(row => row.feature === feature.key)?.count ?? 0,
  }));
  const maximum = Math.max(1, ...activity.map(feature => feature.count));
  const totalRequests = activity.reduce((total, feature) => total + feature.count, 0);

  return (
    <main className={styles.shell}>
      <aside className={styles.sidebar}>
        <Link href="#overview" className={styles.brand}>
          <img src="/logo.svg" alt="" className="h-6 w-6 dark:invert" />
          <span>neurosync</span>
        </Link>
        <nav className={styles.navigation} aria-label="Admin navigation">
          <a href="#overview"><LayoutDashboard size={18} /><span>Overview</span></a>
          <a href="#usage"><Activity size={18} /><span>Application usage</span></a>
          <a href="#users"><Users size={18} /><span>Registered users</span></a>
        </nav>
        <div className={styles.sidebarFooter}>
          <Link href="/gmail" className={styles.backLink}><ArrowLeft size={18} /> My workspace</Link>
          {session && (
            <div className={styles.profile} data-account-menu-placement="responsive">
              <div className={styles.avatar} aria-hidden="true">{session.user.name.charAt(0).toUpperCase() || "A"}</div>
              <div className={styles.profileText}>
                <strong>{session.user.name}</strong>
                <span>{session.user.email}</span>
              </div>
              <AccountActions isAdmin onLogout={() => {
                queryClient.clear();
                void signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/"; } } });
              }} />
            </div>
          )}
        </div>
      </aside>

      <div className={styles.content} id="overview">
        <header className={styles.pageHeader}>
          <div>
            <h1>Admin dashboard</h1>
            <p>Users, integrations and application activity</p>
          </div>
          <div className={styles.headerActions}>
            <span className={styles.readOnly}><ShieldCheck size={16} /> Read-only access</span>
          </div>
        </header>

        {overview.error && <p role="alert" className={styles.error}>{overview.error.message}</p>}
        <section className={styles.metrics} aria-label="User metrics">
          {cards.map(({ label, value, icon: Icon }) => (
            <article key={label} className={styles.metric}>
              <div className={styles.metricLabel}>{label}<Icon size={19} strokeWidth={1.75} /></div>
              <strong>{value ?? "—"}</strong>
            </article>
          ))}
        </section>
        <p className={styles.metricNote}>Active users have an unexpired session. Connection status indicates stored authorization.</p>

        <section id="usage" className={styles.panel} aria-labelledby="usage-title">
          <header className={styles.panelHeader}>
            <div>
              <h2 id="usage-title">Application usage</h2>
              <p>Successful feature requests · Last 30 days</p>
            </div>
            <div className={styles.usageTotal}>
              <strong>{stats ? totalRequests.toLocaleString() : "—"}</strong>
              <span>total requests</span>
            </div>
          </header>
          <div className={styles.usageRows}>
            {activity.map(({ key, label, icon: Icon, count }) => (
              <div key={key} className={styles.usageRow}>
                <div className={styles.featureLabel}><Icon size={17} strokeWidth={1.75} /> {label}</div>
                <div className={styles.barTrack} aria-hidden="true">
                  <div className={styles.barFill} style={{ width: `${(count / maximum) * 100}%` }} />
                </div>
                <strong className={styles.requestCount}>{stats ? count.toLocaleString() : "—"}</strong>
              </div>
            ))}
          </div>
        </section>

        <section id="users" className={styles.panel} aria-labelledby="users-title">
          <header className={styles.panelHeader}>
            <div>
              <h2 id="users-title">Registered users</h2>
              <p>{users.data ? `${users.data.total} matching ${users.data.total === 1 ? "account" : "accounts"}` : "User account directory"}</p>
            </div>
            <label className={styles.search}>
              <Search size={17} strokeWidth={1.75} />
              <input
                aria-label="Search users"
                placeholder="Search name or email"
                value={search}
                onChange={event => { setSearch(event.target.value); setPage(0); }}
              />
            </label>
          </header>

          {users.isPending && <p role="status" className={styles.empty}>Loading users…</p>}
          {users.error && <p role="alert" className={styles.error}>{users.error.message}</p>}
          {users.data && (
            <div className={styles.tableWrap} role="region" aria-label="Registered users table" tabIndex={0}>
              <table className={styles.table}>
                <thead>
                  <tr>{["User", "Role", "Registered", "Status", "Gmail", "Calendar", "Requests (30d)"].map(label => <th key={label} scope="col">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {users.data.rows.map(user => (
                    <tr key={user.id}>
                      <td>
                        <div className={styles.userCell}>
                          <div className={styles.avatar} aria-hidden="true">{user.name.charAt(0).toUpperCase() || "U"}</div>
                          <div className={styles.profileText}><strong>{user.name}</strong><span>{user.email}</span></div>
                        </div>
                      </td>
                      <td><span className={styles.role}>{user.role === "admin" && <ShieldCheck size={13} />}{user.role}</span></td>
                      <td>{user.createdAt.toLocaleDateString()}</td>
                      <td><Status connected={user.active} positive="Active" negative="Inactive" /></td>
                      <td><Status connected={user.gmailConnected} /></td>
                      <td><Status connected={user.calendarConnected} /></td>
                      <td className={styles.numeric}>{user.requestsLast30Days.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {users.data.rows.length === 0 && <p className={styles.empty}>No users found.</p>}
            </div>
          )}
          <footer className={styles.panelFooter}>
            <span>Page {page + 1}{users.data && ` of ${Math.max(1, Math.ceil(users.data.total / 25))}`}</span>
            <div className={styles.pagination}>
              <button disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
              <button disabled={!users.data || (page + 1) * 25 >= users.data.total} onClick={() => setPage(page + 1)}>Next <ChevronRight size={16} /></button>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
