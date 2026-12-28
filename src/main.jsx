import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree/wght.css'
import './styles.css'
import App from './App'
import { Catch } from './Figures'
import './install'

createRoot(document.getElementById('root')).render(<Catch instead={() => <div className="app"><main><h1>Something went wrong</h1><p>Your log is safe on this device. Open the page again to carry on.</p><button className="log" onClick={() => location.reload()}>Open again</button></main></div>}><App /></Catch>)
