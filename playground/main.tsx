import { createRoot } from 'react-dom/client'
import { Playground } from './Playground'

createRoot(document.getElementById('root') ?? document.body).render(<Playground />)
