
// FRONTEND ROUTES: Add or change the page URLs and the components rendered for each route here.
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import Login from "./pages/login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/dashboard";
import DateSheet from "./pages/datesheet";

import HallPage from "./pages/hall";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/LOGIN"
          element={<Login />}
        />

        <Route
          path="/signup"
          element={<Signup />}
        />

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/datesheet"
          element={<DateSheet />}
        />
        <Route path="/halls" element={<HallPage />} />
        {/* Redirect unknown URLs to the login page */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
