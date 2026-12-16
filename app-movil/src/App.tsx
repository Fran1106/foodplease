// App móvil del cliente de FoodPlease (Semana 11).
// El diseño y las pantallas vienen del mockup de Figma Make (Semana 9); en esta versión
// los datos fijos se reemplazaron por la API REST del backend Django y la app se
// empaqueta con Ionic + Capacitor.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IonAlert, IonApp, IonSpinner, IonToast } from '@ionic/react'
import heroImage from './assets/foodplease-hero.jpg'
import { api, ApiError, storage } from './api'
import type { Category, Order, OrderStatus, Product, Session } from './api'

type Screen =
  | 'welcome'
  | 'login'
  | 'signup'
  | 'home'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'confirmation'
  | 'tracking'
  | 'orders'
  | 'profile'

type CartLine = { product: Product; qty: number }

// Pantallas que exigen sesión: el menú se ve sin cuenta, igual que en la web.
const PRIVATE_SCREENS: Screen[] = ['checkout', 'confirmation', 'tracking', 'orders', 'profile']

// Fotos del mockup de Figma, usadas solo cuando el local todavía no subió una foto.
const FALLBACK_IMAGES: Record<string, string> = {
  'pasta con salsa boloñesa': 'https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=600&q=85',
  'lasaña de verduras': 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?auto=format&fit=crop&w=600&q=85',
  'ñoquis al pesto': 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=600&q=85',
  'pastel de choclo': heroImage,
  'cazuela de vacuno': 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=85',
  'empanada de pino': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=85',
  'ensalada chilena': 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=85',
  'ensalada césar': 'https://images.unsplash.com/photo-1546793665-c74683f339c1?auto=format&fit=crop&w=600&q=85',
  'leche asada': 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=600&q=85',
  'mote con huesillo': 'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=600&q=85',
  'bebida en lata 350 ml': 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=85',
  'jugo natural': 'https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?auto=format&fit=crop&w=600&q=85',
  'agua mineral 500 ml': 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=600&q=85',
}

const imageOf = (p: { name: string; image: string | null }) =>
  p.image || FALLBACK_IMAGES[p.name.toLowerCase()] || heroImage

const money = (value: number) => `$${value.toLocaleString('es-CL')}`

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// Línea de tiempo del seguimiento (estados de la Sumativa 1)
const TIMELINE: { status: OrderStatus; label: string; detail: string }[] = [
  { status: 'pagado', label: 'Pagado', detail: 'Pago confirmado' },
  { status: 'en_preparacion', label: 'En preparación', detail: 'La cocina ya comenzó' },
  { status: 'listo', label: 'Listo', detail: 'Esperando al repartidor' },
  { status: 'en_reparto', label: 'En reparto', detail: 'El repartidor salió del local' },
  { status: 'entregado', label: 'Entregado', detail: '¡Que lo disfrutes!' },
]

const HEADLINE: Record<OrderStatus, string> = {
  pagado: 'La Modena recibió tu pedido',
  en_preparacion: 'La Modena está preparando tu pedido',
  listo: 'Tu pedido está listo',
  en_reparto: 'Tu pedido va en camino',
  entregado: 'Tu pedido fue entregado',
  devuelto: 'Tu pedido fue devuelto',
}

const isFinished = (o: Order) => o.status === 'entregado' || o.status === 'devuelto'
const itemCount = (o: Order) => o.items.reduce((n, i) => n + i.quantity, 0)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 11 9-8 9 8" /><path d="M5 10v10h14V10M9 20v-6h6v6" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    cart: <><path d="M3 4h2l2.3 10.5a2 2 0 0 0 2 1.5h7.8a2 2 0 0 0 1.9-1.4L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    orders: <><path d="M6 3h12v18H6z" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    back: <path d="m15 18-6-6 6-6" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    bike: <><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="m6 17 4-7 4 7h4l-3-7h-5M13 7h3" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
    logout: <><path d="M10 5H5v14h5M14 8l4 4-4 4M9 12h9" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    refresh: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className={`logo ${light ? 'logo-light' : ''}`}>
      <span className="logo-mark"><span>F</span></span>
      <span>Food<span>Please</span></span>
    </div>
  )
}

function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="page-header">
      {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Volver"><Icon name="back" /></button> : <span className="header-space" />}
      <h1>{title}</h1>
      <span className="header-space">{right}</span>
    </header>
  )
}

function Loading({ text }: { text: string }) {
  return <div className="state-box"><IonSpinner name="crescent" /><p>{text}</p></div>
}

function ErrorBox({ text, onRetry }: { text: string; onRetry: () => void }) {
  return <div className="state-box"><p>{text}</p><button className="outline-btn" onClick={onRetry}>Reintentar</button></div>
}

function BottomNav({ screen, go, cartCount, onSearch }: { screen: Screen; go: (s: Screen) => void; cartCount: number; onSearch: () => void }) {
  const nav: [Screen | 'search', string, string][] = [
    ['home', 'Inicio', 'home'],
    ['search', 'Buscar', 'search'],
    ['cart', 'Carrito', 'cart'],
    ['orders', 'Pedidos', 'orders'],
    ['profile', 'Perfil', 'user'],
  ]
  return (
    <nav className="bottom-nav">
      {nav.map(([target, label, icon]) => {
        const active = screen === target || (target === 'orders' && screen === 'tracking')
        return (
          <button key={label} className={active ? 'active' : ''} onClick={() => (target === 'search' ? onSearch() : go(target))}>
            <span className="nav-icon"><Icon name={icon} size={21} />{target === 'cart' && cartCount > 0 && <b>{cartCount}</b>}</span>
            <small>{label}</small>
          </button>
        )
      })}
    </nav>
  )
}

function AuthScreen({ signup, go, onSession, toast }: { signup?: boolean; go: (s: Screen) => void; onSession: (s: Session) => void; toast: (t: string) => void }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return toast('Completa tu usuario y contraseña.')
    setBusy(true)
    try {
      if (signup) {
        onSession(await api.register(username.trim(), email.trim(), password))
      } else {
        const { token } = await api.login(username.trim(), password)
        onSession({ token, username: username.trim() })
      }
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Ocurrió un error, intenta de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen auth-screen">
      <Header title={signup ? 'Crear cuenta' : 'Iniciar sesión'} onBack={() => go('home')} />
      <form className="auth-body" onSubmit={submit}>
        <Logo />
        <h2>{signup ? '¡Qué bueno tenerte acá!' : '¡Hola de nuevo!'}</h2>
        <p>{signup ? 'Crea tu cuenta para pedir en pocos pasos.' : 'Ingresa para continuar con tu pedido.'}</p>
        <label>Usuario<input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Ej: camila" /></label>
        {signup && <label>Correo electrónico (opcional)<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" /></label>}
        <label>Contraseña<input type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" /></label>
        <button className="primary-btn" type="submit" disabled={busy}>
          {busy ? <IonSpinner name="dots" /> : signup ? 'Crear mi cuenta' : 'Iniciar sesión'}
        </button>
        <p className="switch-auth">{signup ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} <button type="button" onClick={() => go(signup ? 'login' : 'signup')}>{signup ? 'Inicia sesión' : 'Regístrate'}</button></p>
      </form>
    </div>
  )
}

function Home({ go, select, session, products, categories, loading, error, reload, cartCount, searchSignal, address }: {
  go: (s: Screen) => void
  select: (p: Product) => void
  session: Session | null
  products: Product[]
  categories: Category[]
  loading: boolean
  error: string
  reload: () => void
  cartCount: number
  searchSignal: number
  address: string
}) {
  const [active, setActive] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const current = active ?? categories[0]?.id ?? null

  useEffect(() => {
    if (searchSignal) searchRef.current?.focus()
  }, [searchSignal])

  const q = query.trim().toLowerCase()
  const shown = q
    ? products.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
    : products.filter((p) => p.category === current)
  const title = q ? `Resultados para “${query.trim()}”` : categories.find((c) => c.id === current)?.name ?? ''
  const initials = session ? session.username.slice(0, 2).toUpperCase() : null

  return (
    <div className="screen has-nav home-screen">
      <div className="home-top">
        <div className="address-line"><span className="pin-circle"><Icon name="pin" size={18} /></span><div><small>Entregar en</small><strong>{address || 'Ingresa tu dirección al pagar'}</strong></div></div>
        <div className="home-heading">
          <div><p>¿Qué se te antoja?</p><h1>Encuentra tu favorito</h1></div>
          <button className="avatar" onClick={() => go(session ? 'profile' : 'login')} aria-label={session ? 'Perfil' : 'Iniciar sesión'}>{initials ?? <Icon name="user" size={20} />}</button>
        </div>
        <div className="search-box"><Icon name="search" size={20} /><input ref={searchRef} aria-label="Buscar" placeholder="Buscar en La Modena" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      </div>
      <main className="scroll-content">
        <div className="restaurant-card">
          <img src={heroImage} alt="Selección de platos de La Modena" />
          <div className="restaurant-overlay"><span className="open-dot">Abierto</span><span>La Modena</span></div>
          <div className="restaurant-info"><div><h2>La Modena</h2><p>Pastas · Chilena · Ensaladas</p></div><span className="rating">4,8</span></div>
          <div className="restaurant-meta"><span><Icon name="clock" size={16} /> 12:00–22:30</span><span><Icon name="bike" size={17} /> 25–35 min</span><span>Envío gratis</span></div>
        </div>
        <div className="section-title"><div><span>NUESTRO MENÚ</span><h2>Elige algo rico</h2></div><span>{plural(products.length, 'plato')}</span></div>
        {loading && <Loading text="Cargando el menú… (la primera carga puede tardar hasta un minuto)" />}
        {!loading && error && <ErrorBox text={error} onRetry={reload} />}
        {!loading && !error && (
          <>
            {!q && <div className="chips">{categories.map((c) => <button key={c.id} className={current === c.id ? 'active' : ''} onClick={() => setActive(c.id)}>{c.name}</button>)}</div>}
            <section className="menu-list">
              <h3>{title}</h3>
              {shown.length === 0 && <p className="muted">No encontramos platos{q ? ' con esa búsqueda' : ''}.</p>}
              {shown.map((p) => <button className="product-row" key={p.id} onClick={() => select(p)}><div><h4>{p.name}</h4><p>{p.description}</p><strong>{money(p.price)}</strong></div><img src={imageOf(p)} alt={p.name} /></button>)}
            </section>
          </>
        )}
      </main>
      <BottomNav screen="home" go={go} cartCount={cartCount} onSearch={() => searchRef.current?.focus()} />
    </div>
  )
}

function ProductDetail({ product, go, add }: { product: Product; go: (s: Screen) => void; add: (p: Product, qty: number) => void }) {
  const [qty, setQty] = useState(1)
  return (
    <div className="screen product-screen">
      <div className="product-photo"><img src={imageOf(product)} alt={product.name} /><button className="floating-back" onClick={() => go('home')} aria-label="Volver"><Icon name="back" /></button></div>
      <div className="product-body">
        <span className="category-label">{product.category_name}</span>
        <h1>{product.name}</h1>
        <p>{product.description}</p>
        <div className="detail-divider" />
        <div className="quantity-line"><div><small>Cantidad</small><div className="qty-control"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Quitar uno"><Icon name="minus" size={18} /></button><strong>{qty}</strong><button onClick={() => setQty(Math.min(20, qty + 1))} aria-label="Agregar uno"><Icon name="plus" size={18} /></button></div></div><strong className="detail-price">{money(product.price * qty)}</strong></div>
        <button className="primary-btn add-btn" onClick={() => add(product, qty)}><span>Agregar al carrito</span><strong>{money(product.price * qty)}</strong></button>
      </div>
    </div>
  )
}

function Cart({ go, cart, setQty, cartCount, onSearch }: { go: (s: Screen) => void; cart: CartLine[]; setQty: (id: number, qty: number) => void; cartCount: number; onSearch: () => void }) {
  const subtotal = cart.reduce((sum, l) => sum + l.product.price * l.qty, 0)
  return (
    <div className="screen has-nav">
      <Header title="Tu carrito" onBack={() => go('home')} />
      <main className="padded scroll-content">
        {cart.length === 0 ? (
          <div className="state-box"><Icon name="cart" size={40} /><p>Tu carrito está vacío.</p><button className="primary-btn" onClick={() => go('home')}>Ver el menú</button></div>
        ) : (
          <>
            <div className="restaurant-mini"><img src={heroImage} alt="" /><div><small>Tu pedido en</small><strong>La Modena</strong></div></div>
            <h2 className="cart-title">Tu selección</h2>
            {cart.map((l) => (
              <div className="cart-item" key={l.product.id}>
                <img src={imageOf(l.product)} alt={l.product.name} />
                <div className="cart-copy"><strong>{l.product.name}</strong><small>{money(l.product.price)} c/u</small><span>{money(l.product.price * l.qty)}</span></div>
                <div className="qty-control small"><button onClick={() => setQty(l.product.id, l.qty - 1)} aria-label="Quitar uno"><Icon name="minus" size={15} /></button><strong>{l.qty}</strong><button onClick={() => setQty(l.product.id, Math.min(20, l.qty + 1))} aria-label="Agregar uno"><Icon name="plus" size={15} /></button></div>
              </div>
            ))}
            <button className="add-more" onClick={() => go('home')}><Icon name="plus" size={17} /> Agregar más productos</button>
            <div className="summary-card"><h3>Resumen</h3><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div><span>Envío</span><strong>Gratis</strong></div><div className="total"><span>Total</span><strong>{money(subtotal)}</strong></div></div>
            <button className="primary-btn" onClick={() => go('checkout')}>Ir a pagar <span>{money(subtotal)}</span></button>
          </>
        )}
      </main>
      <BottomNav screen="cart" go={go} cartCount={cartCount} onSearch={onSearch} />
    </div>
  )
}

function Checkout({ go, cart, defaultAddress, pay }: { go: (s: Screen) => void; cart: CartLine[]; defaultAddress: string; pay: (address: string) => Promise<void> }) {
  const [address, setAddress] = useState(defaultAddress)
  const [busy, setBusy] = useState(false)
  const total = cart.reduce((sum, l) => sum + l.product.price * l.qty, 0)

  const submit = async () => {
    setBusy(true)
    try {
      await pay(address.trim())
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen">
      <Header title="Confirmar pedido" onBack={() => go('cart')} />
      <main className="padded scroll-content checkout">
        <h3>Dirección de entrega</h3>
        <label className="choice-card address-input"><span className="choice-icon"><Icon name="pin" /></span><input value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} placeholder="Calle, número, depto. y comuna" aria-label="Dirección de entrega" /></label>
        <h3>Método de pago</h3>
        <div className="choice-card selected"><span className="choice-icon"><Icon name="card" /></span><span><strong>Crédito o débito</strong><small>•••• •••• •••• 4242</small></span><span className="radio-dot" /></div>
        <div className="secure-note">Pago simulado · No se realizará ningún cobro</div>
        <h3>Resumen del pedido</h3>
        <div className="summary-card">
          {cart.map((l) => <div key={l.product.id}><span>{l.qty} × {l.product.name}</span><strong>{money(l.product.price * l.qty)}</strong></div>)}
          <div><span>Envío</span><strong>Gratis</strong></div>
          <div className="total"><span>Total a pagar</span><strong>{money(total)}</strong></div>
        </div>
        <button className="primary-btn pay-btn" onClick={submit} disabled={busy || cart.length === 0 || !address.trim()}>
          {busy ? <IonSpinner name="dots" /> : <><span>Pagar</span><strong>{money(total)}</strong></>}
        </button>
        <p className="terms">El precio final lo confirma La Modena al recibir tu pedido.</p>
      </main>
    </div>
  )
}

function Confirmation({ go, order, track }: { go: (s: Screen) => void; order: Order; track: (id: number) => void }) {
  return (
    <div className="screen confirmation-screen">
      <main className="confirmation-content">
        <div className="success-mark"><Icon name="check" size={38} /></div>
        <span className="eyebrow">PEDIDO CONFIRMADO</span>
        <h1>¡Tu pedido ya está<br />en La Modena!</h1>
        <p>Puedes seguir su estado en Mis pedidos.</p>
        <div className="receipt">
          <div className="receipt-top"><span>FoodPlease</span><small>Comprobante digital</small></div>
          <div className="receipt-number"><small>N.º DE PEDIDO</small><strong>#{order.id}</strong></div>
          {order.items.map((i) => <div className="receipt-row" key={i.product}><span>{i.quantity} × {i.product_name}</span><strong>{money(i.subtotal)}</strong></div>)}
          <div className="receipt-row total"><span>Total pagado</span><strong>{money(order.total)}</strong></div>
          <div className="receipt-footer"><span><Icon name="card" size={17} /> Terminada en 4242</span><span>{dateTime(order.created)}</span></div>
        </div>
        <button className="primary-btn" onClick={() => track(order.id)}>Seguir mi pedido</button>
        <button className="text-link" onClick={() => go('home')}>Volver al inicio</button>
      </main>
    </div>
  )
}

function Tracking({ go, session, orderId, onAuthError, cartCount, onSearch }: { go: (s: Screen) => void; session: Session; orderId: number; onAuthError: (e: unknown) => boolean; cartCount: number; onSearch: () => void }) {
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setOrder(await api.order(session.token, orderId))
      setError('')
    } catch (e) {
      if (!onAuthError(e)) setError(e instanceof ApiError ? e.message : 'No pudimos cargar el pedido.')
    }
  }, [session.token, orderId, onAuthError])

  // Consulta periódica del estado (Sumativa 3: primero polling, luego notificaciones).
  useEffect(() => {
    load()
    const timer = window.setInterval(load, 10000)
    return () => window.clearInterval(timer)
  }, [load])

  const step = order ? TIMELINE.findIndex((t) => t.status === order.status) : -1
  return (
    <div className="screen has-nav">
      <Header title="Sigue tu pedido" onBack={() => go('orders')} right={<button className="icon-btn" onClick={load} aria-label="Actualizar"><Icon name="refresh" size={19} /></button>} />
      <main className="padded scroll-content tracking">
        {!order && !error && <Loading text="Cargando tu pedido…" />}
        {!order && error && <ErrorBox text={error} onRetry={load} />}
        {order && (
          <>
            <div className="tracking-hero"><span className="bike-circle"><Icon name="bike" size={32} /></span><span><small>{isFinished(order) ? 'Pedido finalizado' : 'Tiempo estimado'}</small><strong>{isFinished(order) ? order.status_display : '25–35 min'}</strong></span></div>
            <h2>{HEADLINE[order.status]}</h2>
            <p className="muted">Pedido #{order.id} · {dateTime(order.created)} · se actualiza solo</p>
            {order.status === 'devuelto' ? (
              <div className="returned-note">El pedido no pudo entregarse y fue devuelto a La Modena. Si tienes dudas, contacta al local.</div>
            ) : (
              <div className="timeline">
                {TIMELINE.map((t, i) => (
                  <div className={`timeline-item ${i <= step ? 'done' : ''} ${i === step ? 'current' : ''}`} key={t.status}>
                    <span className="timeline-dot">{i <= step && <Icon name="check" size={13} />}</span>
                    <div><strong>{t.label}</strong><small>{i <= step ? t.detail : ''}</small></div>
                    {i === step && order.status !== 'entregado' && <span className="status-pill">Ahora</span>}
                  </div>
                ))}
              </div>
            )}
            <div className="delivery-card"><Icon name="pin" /><div><small>Entrega en</small><strong>{order.address}</strong></div></div>
          </>
        )}
      </main>
      <BottomNav screen="tracking" go={go} cartCount={cartCount} onSearch={onSearch} />
    </div>
  )
}

function Orders({ go, session, track, repeat, onAuthError, cartCount, onSearch }: { go: (s: Screen) => void; session: Session; track: (id: number) => void; repeat: (o: Order) => void; onAuthError: (e: unknown) => boolean; cartCount: number; onSearch: () => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setOrders(await api.orders(session.token))
    } catch (e) {
      if (!onAuthError(e)) setError(e instanceof ApiError ? e.message : 'No pudimos cargar tus pedidos.')
    }
  }, [session.token, onAuthError])

  useEffect(() => {
    load()
  }, [load])

  const current = orders?.filter((o) => !isFinished(o)) ?? []
  const past = orders?.filter(isFinished) ?? []
  const card = (o: Order, live: boolean) => (
    <div className={`order-card ${live ? 'current-order' : ''}`} key={o.id}>
      <button className="order-head" onClick={() => track(o.id)}>
        <img src={heroImage} alt="" />
        <span><strong>La Modena</strong><small>{dateTime(o.created)} · #{o.id}</small></span>
        <span className={live ? 'status-pill' : 'delivered'}>{o.status_display}</span>
      </button>
      <div className="order-bottom">
        <span>{plural(itemCount(o), 'producto')} · {money(o.total)}</span>
        {live ? <button onClick={() => track(o.id)}><strong>Ver seguimiento <Icon name="chevron" size={15} /></strong></button> : <button onClick={() => repeat(o)}><strong>Repetir pedido</strong></button>}
      </div>
    </div>
  )

  return (
    <div className="screen has-nav">
      <Header title="Mis pedidos" right={<button className="icon-btn" onClick={load} aria-label="Actualizar"><Icon name="refresh" size={19} /></button>} />
      <main className="padded scroll-content">
        {!orders && !error && <Loading text="Cargando tus pedidos…" />}
        {error && <ErrorBox text={error} onRetry={load} />}
        {orders && orders.length === 0 && <div className="state-box"><Icon name="orders" size={40} /><p>Aún no tienes pedidos.</p><button className="primary-btn" onClick={() => go('home')}>Ver el menú</button></div>}
        {current.length > 0 && <><span className="section-kicker">EN CURSO</span>{current.map((o) => card(o, true))}</>}
        {past.length > 0 && <><span className="section-kicker past">ANTERIORES</span>{past.map((o) => card(o, false))}</>}
      </main>
      <BottomNav screen="orders" go={go} cartCount={cartCount} onSearch={onSearch} />
    </div>
  )
}

function Profile({ go, session, logout, cartCount, onSearch }: { go: (s: Screen) => void; session: Session; logout: () => void; cartCount: number; onSearch: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="screen has-nav">
      <Header title="Perfil" />
      <main className="padded scroll-content profile">
        <div className="profile-card"><span className="profile-avatar">{session.username.slice(0, 2).toUpperCase()}</span><div><h2>{session.username}</h2><small>Cliente FoodPlease</small></div></div>
        <div className="profile-menu">
          <button onClick={() => go('orders')}><span className="menu-icon"><Icon name="orders" size={20} /></span><span><strong>Mis pedidos</strong><small>Seguimiento e historial</small></span><Icon name="chevron" size={17} /></button>
        </div>
        <button className="logout-btn" onClick={() => setConfirm(true)}><Icon name="logout" /> Cerrar sesión</button>
        <p className="version">FoodPlease v1.0 · Ionic + Capacitor</p>
      </main>
      <IonAlert
        isOpen={confirm}
        header="Cerrar sesión"
        message="¿Quieres cerrar tu sesión en este teléfono?"
        buttons={[
          { text: 'Cancelar', role: 'cancel' },
          { text: 'Cerrar sesión', role: 'destructive', handler: logout },
        ]}
        onDidDismiss={() => setConfirm(false)}
      />
      <BottomNav screen="profile" go={go} cartCount={cartCount} onSearch={onSearch} />
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('welcome')
  const [afterLogin, setAfterLogin] = useState<Screen>('home')
  const [session, setSession] = useState<Session | null>(null)
  const [cart, setCart] = useState<CartLine[]>([])
  const [address, setAddress] = useState('')
  const [ready, setReady] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [menuLoading, setMenuLoading] = useState(true)
  const [menuError, setMenuError] = useState('')
  const [selected, setSelected] = useState<Product | null>(null)
  const [lastOrder, setLastOrder] = useState<Order | null>(null)
  const [trackingId, setTrackingId] = useState<number | null>(null)
  const [toastText, setToastText] = useState('')
  const [searchSignal, setSearchSignal] = useState(0)

  const toast = useCallback((text: string) => setToastText(text), [])

  const loadMenu = useCallback(async () => {
    setMenuLoading(true)
    setMenuError('')
    try {
      const [cats, prods] = await Promise.all([api.categories(), api.products()])
      setCategories(cats)
      setProducts(prods)
      // Si el local marcó algo como agotado, se saca del carrito y se actualizan precios.
      setCart((lines) => lines.flatMap((l) => {
        const fresh = prods.find((p) => p.id === l.product.id)
        return fresh ? [{ ...l, product: fresh }] : []
      }))
    } catch (e) {
      setMenuError(e instanceof ApiError ? e.message : 'No pudimos cargar el menú.')
    } finally {
      setMenuLoading(false)
    }
  }, [])

  // Al abrir la app se recuperan la sesión, el carrito y la última dirección.
  useEffect(() => {
    ;(async () => {
      const [s, c, a] = await Promise.all([storage.get<Session>('session'), storage.get<CartLine[]>('cart'), storage.get<string>('address')])
      if (s) setSession(s)
      if (c) setCart(c)
      if (a) setAddress(a)
      setReady(true)
    })()
    loadMenu()
  }, [loadMenu])

  useEffect(() => {
    if (ready) storage.set('cart', cart)
  }, [cart, ready])

  const go = useCallback((next: Screen) => {
    // Pagar, ver pedidos o el perfil exigen sesión: se pide login y luego se continúa.
    if (PRIVATE_SCREENS.includes(next) && !session) {
      setAfterLogin(next)
      setScreen('login')
      return
    }
    setScreen(next)
  }, [session])

  const onSession = async (s: Session) => {
    setSession(s)
    await storage.set('session', s)
    toast(`¡Hola, ${s.username}!`)
    setScreen(afterLogin)
    setAfterLogin('home')
  }

  const logout = useCallback(async () => {
    // Si falla (sin conexión o token ya vencido), igual se cierra la sesión en el teléfono
    if (session) await api.logout(session.token).catch(() => null)
    setSession(null)
    await storage.remove('session')
    setScreen('home')
  }, [session])

  // Si el token ya no sirve, se cierra la sesión y se vuelve al login.
  const onAuthError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) {
      setSession(null)
      storage.remove('session')
      toast(e.message)
      setScreen('login')
      return true
    }
    return false
  }, [toast])

  const addToCart = (product: Product, qty: number) => {
    setCart((lines) => {
      const found = lines.find((l) => l.product.id === product.id)
      if (found) return lines.map((l) => (l.product.id === product.id ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
      return [...lines, { product, qty }]
    })
    toast(`${product.name} agregado al carrito`)
    setScreen('cart')
  }

  const setQty = (id: number, qty: number) =>
    setCart((lines) => (qty <= 0 ? lines.filter((l) => l.product.id !== id) : lines.map((l) => (l.product.id === id ? { ...l, qty } : l))))

  const pay = async (deliveryAddress: string) => {
    if (!session) return go('login')
    try {
      const order = await api.createOrder(session.token, deliveryAddress, cart.map((l) => ({ product: l.product.id, quantity: l.qty })))
      setLastOrder(order)
      setCart([])
      setAddress(deliveryAddress)
      await storage.set('address', deliveryAddress)
      setScreen('confirmation')
    } catch (e) {
      if (onAuthError(e)) return
      toast(e instanceof ApiError ? e.message : 'No pudimos crear tu pedido.')
      // Si falló porque un producto se agotó, se recarga el menú y el carrito.
      if (e instanceof ApiError && e.status === 400) loadMenu()
    }
  }

  const track = (id: number) => {
    setTrackingId(id)
    go('tracking')
  }

  const repeat = (order: Order) => {
    const available = order.items.flatMap((i) => {
      const p = products.find((x) => x.id === i.product)
      return p ? [{ product: p, qty: i.quantity }] : []
    })
    if (available.length === 0) return toast('Los productos de ese pedido ya no están disponibles.')
    setCart(available)
    if (available.length < order.items.length) toast('Algunos productos ya no están disponibles y no se agregaron.')
    setScreen('cart')
  }

  const focusSearch = () => {
    setScreen('home')
    setSearchSignal((n) => n + 1)
  }

  const cartCount = useMemo(() => cart.reduce((n, l) => n + l.qty, 0), [cart])

  return (
    <IonApp>
      <div className="app-shell">
        {screen === 'welcome' && (
          <div className="screen welcome-screen">
            <img className="welcome-image" src={heroImage} alt="Platos chilenos de La Modena" />
            <div className="welcome-shade" />
            <div className="welcome-content">
              <Logo light />
              <div><span className="welcome-kicker">TU ANTOJO, A TU PUERTA</span><h1>Comer rico<br />es así de fácil.</h1><p>Conectamos tu mesa con los mejores restaurantes de tu barrio.</p></div>
              <div className="welcome-actions"><button className="primary-btn" onClick={() => go('home')}>Ver menú</button>{!session && <button className="glass-btn" onClick={() => go('login')}>Iniciar sesión</button>}<small>La Modena · Santiago de Chile</small></div>
            </div>
          </div>
        )}
        {screen === 'login' && <AuthScreen go={setScreen} onSession={onSession} toast={toast} />}
        {screen === 'signup' && <AuthScreen signup go={setScreen} onSession={onSession} toast={toast} />}
        {screen === 'home' && <Home go={go} select={(p) => { setSelected(p); setScreen('product') }} session={session} products={products} categories={categories} loading={menuLoading} error={menuError} reload={loadMenu} cartCount={cartCount} searchSignal={searchSignal} address={address} />}
        {screen === 'product' && selected && <ProductDetail product={selected} go={go} add={addToCart} />}
        {screen === 'cart' && <Cart go={go} cart={cart} setQty={setQty} cartCount={cartCount} onSearch={focusSearch} />}
        {screen === 'checkout' && session && <Checkout go={go} cart={cart} defaultAddress={address} pay={pay} />}
        {screen === 'confirmation' && lastOrder && <Confirmation go={go} order={lastOrder} track={track} />}
        {screen === 'tracking' && session && trackingId && <Tracking go={go} session={session} orderId={trackingId} onAuthError={onAuthError} cartCount={cartCount} onSearch={focusSearch} />}
        {screen === 'orders' && session && <Orders go={go} session={session} track={track} repeat={repeat} onAuthError={onAuthError} cartCount={cartCount} onSearch={focusSearch} />}
        {screen === 'profile' && session && <Profile go={go} session={session} logout={logout} cartCount={cartCount} onSearch={focusSearch} />}
      </div>
      <IonToast isOpen={!!toastText} message={toastText} duration={2500} position="top" onDidDismiss={() => setToastText('')} />
    </IonApp>
  )
}
