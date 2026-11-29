import 'server-only'

export function isCompanyOwnerId(userId: string | undefined) {
  return Boolean(userId && userId === process.env.MF_COMPANY_OWNER_ID)
}
