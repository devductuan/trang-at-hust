import { redirect } from "next/navigation";

/** /admin opens the first admin subpage. */
export default function AdminIndex() {
  redirect("/admin/settings");
}
