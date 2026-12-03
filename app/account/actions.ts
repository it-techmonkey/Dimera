"use server";

import { revalidatePath } from "next/cache";
import { getCustomer } from "@/lib/customer/auth";
import { savePhone } from "@/lib/customer/data";
import { cleanText } from "@/lib/text";

export type AccountResult = { ok?: boolean; error?: string };

/** Saves the customer's phone number, so the booking form can fill it in. */
export async function savePhoneAction(
  _previous: AccountResult,
  form: FormData,
): Promise<AccountResult> {
  const customer = await getCustomer();
  if (!customer) return { error: "Please sign in again." };

  const value = form.get("phone");
  const phone = typeof value === "string" ? cleanText(value) : "";
  if (phone && (phone.length > 40 || phone.replace(/\D/g, "").length < 7))
    return { error: "Please enter a phone number we can reach you on, or leave it empty." };

  try {
    if (!(await savePhone(customer.id, phone || null)))
      return { error: "Please sign in again." };
  } catch (error) {
    console.error("[account] could not save the phone number", error);
    return { error: "That could not be saved. Please try again in a moment." };
  }
  revalidatePath("/account");
  return { ok: true };
}
