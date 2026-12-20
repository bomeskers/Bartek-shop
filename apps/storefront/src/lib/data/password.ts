"use server"

import { sdk } from "@lib/config"

export async function requestPasswordReset(
  _currentState: unknown,
  formData: FormData
): Promise<{ state: "success" | "error"; error?: string }> {
  const email = String(formData.get("email") || "")
  if (!email) {
    return { state: "error", error: "Email is required" }
  }

  try {
    await sdk.auth.resetPassword("customer", "emailpass", {
      identifier: email,
    })
    return { state: "success" }
  } catch (error) {
    return { state: "error", error: String(error) }
  }
}

export async function resetPassword(
  _currentState: unknown,
  formData: FormData
): Promise<{ state: "success" | "error"; error?: string }> {
  const email = String(formData.get("email") || "")
  const token = String(formData.get("token") || "")
  const password = String(formData.get("password") || "")

  if (!email || !token || !password) {
    return { state: "error", error: "Email, token, and password are required" }
  }

  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      { email, password },
      token
    )
    return { state: "success" }
  } catch (error) {
    return { state: "error", error: String(error) }
  }
}
