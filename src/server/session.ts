import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { core } from "./core";

/**
 * The signed-in user and their Learner. Sends visitors without a valid
 * session to the sign-in page.
 */
export async function requireLearner() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const learner = await core.ensureLearner(session.user.id);
  return { user: session.user, learner };
}
