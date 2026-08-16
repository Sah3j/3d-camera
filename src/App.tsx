import { Nav } from './components/Nav'
import { Hero } from './sections/Hero'
import { Features } from './sections/Features'
import { Specs } from './sections/Specs'
import { Footer } from './sections/Footer'

/**
 * Every section owns its own vertical padding, so this file is a plain stack and
 * any one section can be swapped without disturbing the others.
 */
export default function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Features />
        <Specs />
      </main>
      <Footer />
    </>
  )
}
