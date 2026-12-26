import { AdminPage } from "@/components/admin/AdminHeader";
import { HomeForm } from "@/components/admin/HomeForm";
import { requireAdmin } from "@/lib/admin-session";
import { getPortfolioForAdmin } from "@/lib/content";

export default async function HomeAdminPage() {
  await requireAdmin();
  const { data, source, updatedAt } = await getPortfolioForAdmin();

  return (
    <AdminPage section="home" description="Work steps, main stack and services." source={source} updatedAt={updatedAt}>
      <HomeForm
        initial={{ featuredStack: data.featuredStack, services: data.services, workflow: data.workflow }}
        resume={data.resume}
      />
    </AdminPage>
  );
}
