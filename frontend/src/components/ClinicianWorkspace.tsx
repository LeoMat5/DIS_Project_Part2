import { useState } from "react";
import Sidebar from "./Sidebar";
import PatientOverview from "./PatientOverview";

export default function ClinicianWorkspace({ navigate }: { navigate: (screen: Screen) => void }) {
  const [active, setActive] = useState("Overview");
  return (
    <main className="workspace">
      <Sidebar mode="patient" active={active} setActive={setActive} navigate={navigate} />
      <div className="workspace__content patient-content">
        <PatientOverview active={active} />
      </div>
    </main>
  );
}