import "@/styles/workspace-theme.css";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auditAdminAccess, getIdentity } from "@/server/authorization";
import AdminDashboard from "./admin-dashboard";

export default async function AdminPage() {
  const identity = await getIdentity(await headers());
  if (!identity) redirect("/");
  const allowed = identity.role === "admin";
  await auditAdminAccess(identity.id, "admin.page", allowed);
  if (!allowed) redirect("/gmail");
  return <AdminDashboard />;
}
