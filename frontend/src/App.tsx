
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
import DutiesPage from "./pages/duties";
import ContactPage from "./pages/contact";
import RulesPage from "./pages/rules";
import StudentsPage from "./pages/students";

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
        <Route path="/duties" element={<DutiesPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/contact" element={<ContactPage />} />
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
