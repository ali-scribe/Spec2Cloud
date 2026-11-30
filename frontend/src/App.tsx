import { Route, Routes } from "react-router";

import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlannerPage } from "./pages/PlannerPage";

/** The three approved routes (design.md, Routing). The app shell is added in task 7. */
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/plan" element={<PlannerPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
