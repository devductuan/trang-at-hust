import type { Metadata } from "next";
import { LoginScreen } from "@/components/admin/LoginScreen";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { isAdmin } from "@/lib/auth";
import { DEFAULT_SETTINGS, getSettings, type Settings } from "@/lib/models/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cài đặt trang" };

export default async function AdminSettingsPage() {
  if (!(await isAdmin())) return <LoginScreen />;

  let settings: Settings = DEFAULT_SETTINGS;
  let loadError = false;
  try {
    settings = await getSettings();
  } catch (err) {
    console.error("[admin] loading settings failed", err);
    loadError = true;
  }

  return (
    <>
      {loadError && (
        <p className="notice notice-error" role="alert" style={{ maxWidth: "40rem", margin: "0 auto 1rem" }}>
          Không thể tải cài đặt hiện tại từ DynamoDB. Bên dưới đang hiển thị giá trị mặc định.
        </p>
      )}
      <SettingsForm settings={settings} />
    </>
  );
}
