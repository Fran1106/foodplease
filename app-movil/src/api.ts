// Conexión de la app con la API REST de FoodPlease (backend Django).
// La URL del backend se define con VITE_API_URL al compilar (ver .env.example).
import { Preferences } from '@capacitor/preferences'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

export type Category = { id: number; name: string; menu_order: number }

export type Product = {
  id: number
  name: string
  description: string
  price: number
  image: string | null
  category: number
  category_name: string
}

export type OrderItem = {
  product: number
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
}

export type OrderStatus = 'pagado' | 'en_preparacion' | 'listo' | 'en_reparto' | 'entregado' | 'devuelto'

export type Order = {
  id: number
  address: string
  status: OrderStatus
  status_display: string
  total: number
  created: string
  items: OrderItem[]
}

export type Session = { token: string; username: string }

// Error con un mensaje listo para mostrar al cliente.
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

// Convierte las respuestas de error de Django REST Framework en un texto legible.
function errorMessage(body: unknown): string {
  if (!body || typeof body !== 'object') return 'Ocurrió un error, intenta de nuevo.'
  const parts: string[] = []
  const walk = (value: unknown) => {
    if (typeof value === 'string') parts.push(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(body)
  const text = parts.join(' ')
  // Django ya responde en español (LANGUAGE_CODE es-cl); solo se simplifica el error de login.
  if (text.includes('No puede iniciar sesión') || text.includes('Unable to log in')) return 'Usuario o contraseña incorrectos.'
  return text || 'Ocurrió un error, intenta de nuevo.'
}

async function request<T>(path: string, options: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Token ${options.token}`
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError('No pudimos conectarnos con FoodPlease. Revisa tu conexión.', 0)
  }
  const body = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) throw new ApiError('Tu sesión expiró, vuelve a iniciar sesión.', 401)
    // La API limita los intentos (por ejemplo, 5 inicios de sesión por minuto)
    if (response.status === 429) throw new ApiError('Hiciste demasiados intentos. Espera un minuto y vuelve a probar.', 429)
    throw new ApiError(errorMessage(body), response.status)
  }
  return body as T
}

export const api = {
  categories: () => request<Category[]>('/api/categorias/'),
  products: () => request<Product[]>('/api/productos/'),
  login: (username: string, password: string) =>
    request<{ token: string }>('/api/auth/token/', { method: 'POST', body: { username, password } }),
  // Borra el token en el servidor para que deje de servir
  logout: (token: string) => request<null>('/api/auth/logout/', { method: 'POST', token }),
  register: (username: string, email: string, password: string) =>
    request<Session>('/api/usuarios/', { method: 'POST', body: { username, email, password } }),
  createOrder: (token: string, address: string, items: { product: number; quantity: number }[]) =>
    request<Order>('/api/pedidos/', { method: 'POST', token, body: { address, items } }),
  orders: (token: string) => request<Order[]>('/api/pedidos/', { token }),
  order: (token: string, id: number) => request<Order>(`/api/pedidos/${id}/`, { token }),
}

// La sesión y el carrito se guardan en el teléfono con Capacitor Preferences (en el
// navegador usa localStorage), así no se pierden al cerrar la app.
export const storage = {
  async get<T>(key: string): Promise<T | null> {
    const { value } = await Preferences.get({ key })
    if (!value) return null
    try {
      return JSON.parse(value) as T
    } catch {
      return null
    }
  },
  set: (key: string, value: unknown) => Preferences.set({ key, value: JSON.stringify(value) }),
  remove: (key: string) => Preferences.remove({ key }),
}
