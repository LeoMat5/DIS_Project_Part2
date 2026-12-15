import { Suspense } from 'react'
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom"

// Container imports
import FrontPageContainer from './containers/FrontPage.tsx'
import LoginPageContainer from './containers/LoginPage.tsx'
import AdminPageContainer from "./containers/AdminPage.tsx"
import StaffPageContainer from "./containers/StaffPage.tsx"
import CustomerPageContainer from "./containers/CustomerPage.tsx"

// Pathing system to navigate the frontend pages.
function App() {
  return (
       <Suspense fallback="loading...">
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element= {<FrontPageContainer />}>
            </Route>
            <Route path="/login" element= {<LoginPageContainer />}>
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