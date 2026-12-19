import { redirect } from "next/navigation";

/** The shared access key was replaced by accounts. */
export default function Page() {
  redirect("/login");
}
