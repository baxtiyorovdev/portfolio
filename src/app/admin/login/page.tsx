import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { isAdminConfigured } from "@/lib/auth";
import { isAdmin } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main>
      <LoginForm configured={isAdminConfigured()} />
    </main>
  );
}
