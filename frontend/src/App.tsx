
import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import UploadPage from "./pages/UploadPage.tsx";
import AnalyticsPage from "./pages/AnalyticsPage.tsx";
import type { AnalysisResult } from "./types/credit";

function App() {
  const [result, setResult] = useState<AnalysisResult | null>(null);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <UploadPage
              onAnalysisComplete={setResult}
            />
          }
        />

        <Route
          path="/analytics"
          element={
            result ? (
              <AnalyticsPage result={result} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
