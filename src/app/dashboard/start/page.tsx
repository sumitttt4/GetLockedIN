import { redirect } from "next/navigation";

export default function StartRedirectPage() {
  redirect("/dashboard?new=1");
}
