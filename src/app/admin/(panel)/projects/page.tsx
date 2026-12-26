import { AdminPage } from "@/components/admin/AdminHeader";
import { ProjectsEditor } from "@/components/admin/ProjectsEditor";
import { requireAdmin } from "@/lib/admin-session";
import { getPortfolioForAdmin } from "@/lib/content";
import { getAllTechnologies, getLaptopParts } from "@/lib/portfolio";

export default async function ProjectsAdminPage() {
  await requireAdmin();
  const { data, source, updatedAt } = await getPortfolioForAdmin();

  return (
    <AdminPage
      section="projects"
      description="The first six appear on the laptop’s screen on the home page, all of them on the Projects page."
      source={source}
      updatedAt={updatedAt}
    >
      <ProjectsEditor initial={data.projects} techSuggestions={getAllTechnologies(data)} parts={getLaptopParts(data)} />
    </AdminPage>
  );
}
