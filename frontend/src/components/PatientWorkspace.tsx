import { useState } from "react";
import Sidebar from "./Sidebar";
import MunicipalitySelect from "./MunicipalitySelect";
import DataSection from "./DataSection";

////////////////////////// Placeholderit / Testaukseen / Poistetaan lopuksi ////////////////////////////
const medicalRecords = [
  ["1.2.2024", "Cholesterol test", "Dr. Matti Matiila", "Lappeenranta", "standard"],
  ["1.2.2024", "Sight test", "Dr. Matti Mattila", "Lappeenranta", "standard"],
  ["24.12.2015", "Knee surgery", "Dr. Pertti Perttilä", "Tuusula", "report"],
];

const prescriptions = [
  ["2.4.2024", "Panadol 500 mg - 10 tablets", "Dr. Matti Matiila", "Lappeenranta", "standard"],
  ["8.9.2024", "Burana 400 mg - 12 tablets", "Dr. Matti Mattila", "Lappeenranta", "standard"],
  ["24.10.2026", "Strepsils 1,2 mg/ 0,6 mg - 24 tablets", "Dr. Markku Markkula", "Tuusula", "report"],
];

///////////////////////////////////////////////////////////////////////////////////////////////////////



export default function PatientWorkspace({ navigate }: { navigate: (screen: Screen) => void }) {
  const [active, setActive] = useState("Patients");
  return (
    <main className="workspace">
      <Sidebar mode="clinician" active={active} setActive={setActive} navigate={navigate} />
      <div className="workspace__content">
        <header className="workspace__title">
          <h1>Patient workspace</h1>
          <MunicipalitySelect />
        </header>
        <section className="profile-strip">
          <span>Mikko Mikkola</span>
          <strong>Lappeenranta</strong>
        </section>
        <DataSection title="Medical records" rows={medicalRecords} add />
        <DataSection title="Prescriptions" rows={prescriptions} add />
      </div>
    </main>
  );
}