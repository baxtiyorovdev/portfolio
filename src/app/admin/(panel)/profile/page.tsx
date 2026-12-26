import { AdminPage } from "@/components/admin/AdminHeader";
import { ProfileForm } from "@/components/admin/ProfileForm";
import { requireAdmin } from "@/lib/admin-session";
import { getPortfolioForAdmin } from "@/lib/content";

export default async function ProfilePage() {
  await requireAdmin();
  const { data, source, updatedAt } = await getPortfolioForAdmin();

  return (
    <AdminPage section="profile" description="Name, photos and contacts, used across the whole site." source={source} updatedAt={updatedAt}>
      <ProfileForm initial={data.about} />
    </AdminPage>
  );
}
