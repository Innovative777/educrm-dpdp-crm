import { WorkspaceDashboard } from "@/components/workspace-dashboard";
import {
  listAssignableCounsellors,
  listRecentInteractionsForUser,
  listStudentsForUser,
} from "@/lib/data/repository";
import { getSessionFromCookies } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const session = await getSessionFromCookies();

  if (!session.accessAllowed) {
    return (
      <WorkspaceDashboard
        initialStudents={[]}
        initialInteractions={[]}
        initialCounsellors={[]}
      />
    );
  }

  const [students, interactions] = await Promise.all([
    listStudentsForUser(session.user),
    listRecentInteractionsForUser(session.user, 20),
  ]);
  const counsellors = listAssignableCounsellors(session.user);

  return (
    <WorkspaceDashboard
      initialStudents={students}
      initialInteractions={interactions}
      initialCounsellors={counsellors}
    />
  );
}
