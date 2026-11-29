import 'server-only'

export function isCompanyOwnerId(userId: string | undefined) {
  return Boolean(userId && userId === process.env.MF_COMPANY_OWNER_ID)
}

export function canUseTeamApi(userId: string | undefined) {
  return isCompanyOwnerId(userId) || Boolean(userId && userId === process.env.MF_TEAM_MEMBER_ID)
}
