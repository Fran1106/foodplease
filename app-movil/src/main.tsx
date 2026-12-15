import React from 'react'
import ReactDOM from 'react-dom/client'
import { setupIonicReact } from '@ionic/react'
import App from './App'

// Estilos base de Ionic (necesarios para sus componentes: alertas, avisos y spinners)
import '@ionic/react/css/core.css'
import './index.css'

setupIonicReact({ mode: 'md' })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
