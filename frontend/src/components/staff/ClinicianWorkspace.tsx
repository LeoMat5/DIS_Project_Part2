import { useState } from "react";
import Sidebar from "../Sidebar";
import PatientOverview from "../customer/PatientOverview";

export default function ClinicianWorkspace({ navigate }: { navigate: (screen: "home") => void }) {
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