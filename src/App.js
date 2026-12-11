// App.js
import React, { useEffect } from "react";
import { RecoilRoot } from "recoil";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Battle from "./screen/BattleScreen";
import MainScreen from "./screen/MainScreen";
import CustomScreen from "./screen/CustomScreen";
import { trackDailyVisit } from "./config/analytics";
import { fetchUsdKrwRate } from "./util/exchangeRate";

function App() {
  useEffect(() => {
    trackDailyVisit();
    fetchUsdKrwRate();
  }, []);

  return (
    <RecoilRoot>
      <div className="App">
        <Router basename="pokemon">
          <Routes>
            <Route path="/battle" element={<Battle />} />
            <Route path="/custom" element={<CustomScreen />} />
            <Route path="/" element={<MainScreen />} />
          </Routes>
        </Router>
      </div>
    </RecoilRoot>
  );
}

export default App;
