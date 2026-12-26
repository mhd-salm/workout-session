import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow-condensed/600.css'
import './styles.css'
import App from './App'
import './install'

createRoot(document.getElementById('root')).render(<App />)
