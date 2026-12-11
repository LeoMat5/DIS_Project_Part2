import { Suspense } from 'react'
import { BrowserRouter, Route, Routes } from "react-router-dom"

// Container imports
import FrontPageContainer from './containers/FrontPageContainer.tsx'
import AdminPageContainer from "./containers/AdminPageContainer"
import StaffPageContainer from "./containers/StaffPageContainer"
import CustomerPageContainer from "./containers/CustomerPageContainer"

function App() {
  return (
       <Suspense fallback="loading...">
        <BrowserRouter>
          <Routes>
            <Route path="/" element= {<FrontPageContainer />}>
            </Route>
            <Route path="/admin" element= {<AdminPageContainer />}>
            </Route>
            <Route path="/staff" element= {<StaffPageContainer />}>
            </Route>
            <Route path="/customer" element= {<CustomerPageContainer />}>
            </Route>
          </Routes>
        </BrowserRouter>
      </Suspense>
  )
}

export default App