import 'server-only'

export function isCompanyOwnerId(userId: string | undefined) {
  return Boolean(userId && userId === process.env.MF_COMPANY_OWNER_ID)
}

export function canUseTeamApi(userId: string | undefined) {
  if (!userId) return false
  const members = (process.env.MF_TEAM_MEMBER_IDS ?? '').split(',').map(id => id.trim())
  return isCompanyOwnerId(userId) || userId === process.env.MF_TEAM_MEMBER_ID || members.includes(userId)
}
