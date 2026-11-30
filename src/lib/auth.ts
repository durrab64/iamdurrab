const KEY = 'purple-aura-auth'

export function login(user: string, pass: string): boolean {
  if (user === 'admin' && pass === 'purpleaura') {
    localStorage.setItem(KEY, '1')
    return true
  }
  return false
}

export function logout() {
  localStorage.removeItem(KEY)
}

export function isAuthed() {
  return localStorage.getItem(KEY) === '1'
}
