export const withoutCustomerEmail = <T extends Record<string, unknown>>(
  payload: T
): T => {
  const next = { ...payload }
  delete next.email
  return next
}
