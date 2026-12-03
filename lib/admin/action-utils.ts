import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";

export type ActionResult = {
  ok?: boolean;
  error?: string;
  /** Something the salon should know even though the change went through. */
  notice?: string;
};

export const FAILED = "That could not be saved. Please try again in a moment.";

/** Runs a change, turning unexpected failures into a message the salon can act on. */
export async function attempt<T extends ActionResult>(
  work: () => Promise<T>,
): Promise<T | { error: string }> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[admin] action failed", error);
    return { error: FAILED };
  }
}

export const refreshAdmin = () => revalidatePath("/admin", "layout");
