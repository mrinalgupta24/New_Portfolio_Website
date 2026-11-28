import { createContext, useContext } from 'react'

// True once the intro screen has started opening onto the page (or when there is no intro).
// The navbar and hero wait for it, so their entrance plays as the page is revealed.
export const IntroContext = createContext(true)
export const useIntroDone = () => useContext(IntroContext)
