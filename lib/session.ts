import { getSessionUser } from './auth'

export async function getSession() {
  return await getSessionUser()
}
