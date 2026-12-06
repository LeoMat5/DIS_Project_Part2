import { Suspense } from 'react'
import { BrowserRouter, Route, Routes } from "react-router-dom"

// Container imports
import FrontPageContainer from './containers/FrontPageContainer'

function App() {
  return (
       <Suspense fallback="loading...">
        <BrowserRouter>
          <Routes>
            <Route path="/" element= {
                <FrontPageContainer />
              }>
            </Route>
          </Routes>
        </BrowserRouter>
      </Suspense>
  )
}

export default App