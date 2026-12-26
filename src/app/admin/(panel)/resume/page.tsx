import { AdminPage } from "@/components/admin/AdminHeader";
import { ResumeForm } from "@/components/admin/ResumeForm";
import { requireAdmin } from "@/lib/admin-session";
import { getPortfolioForAdmin } from "@/lib/content";

export default async function ResumeAdminPage() {
  await requireAdmin();
  const { data, source, updatedAt } = await getPortfolioForAdmin();

  return (
    <AdminPage
      section="resume"
      description="Skills, schools and courses for the Resume page and the 3D laptop."
      source={source}
      updatedAt={updatedAt}
    >
      <ResumeForm initial={data.resume} workflow={data.workflow} />
    </AdminPage>
  );
}
