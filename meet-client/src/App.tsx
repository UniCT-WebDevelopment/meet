import { Routes, Route, BrowserRouter } from "react-router-dom";
import { ToastContainer } from "react-toastify";

import "./App.css";
import SignUpPage from "./pages/SignUpPage";
import SignInPage from "./pages/SignInPage";
import HomePage from "./pages/HomePage";
import CallPage from "./pages/CallPage";
import Authorizer from "./components/Authorizer";

function App() {
  return (
    <BrowserRouter>
      <ToastContainer />
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route
          path="/"
          element={
            <Authorizer>
              <HomePage />
            </Authorizer>
          }
        />
        <Route
          path="/call/:callId"
          element={
            <Authorizer>
              <CallPage />
            </Authorizer>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
