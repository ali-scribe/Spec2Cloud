import { Route, Routes } from "react-router";

import { PlatformLayout } from "./layout/PlatformLayout";
import { DocsPage } from "./views/DocsPage";
import { HomePage } from "./views/HomePage";
import { NotFoundPage } from "./views/NotFoundPage";
import { PlannerPage } from "./views/PlannerPage";
import { TemplatesPage } from "./views/TemplatesPage";

/** Brand-new Spec2Cloud frontend routes, completely rebuilt from scratch. */
export function App() {
  return (
    <Routes>
      <Route element={<PlatformLayout />}>
        <Route index element={<HomePage />} />
        <Route path="plan" element={<PlannerPage />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="docs" element={<DocsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
