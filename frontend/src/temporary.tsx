import { useMemo, useState } from "react";
import bankChevron from "./assets/1b97e.svg";
import addRecordIcon from "./assets/a53db.svg";
import loginPanelShape from "./assets/59745.svg";
import municipalityChevron from "./assets/e0671.svg";
import Brand from "./components/Brand";
import type { Screen } from "./types";

// Containers
// import FrontPageContainer from "./containers/FrontPageContainer.tsx";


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

const services = [
  ["General doctor", "Terveyspiste"],
  ["Laboratory tests", "Ampiainen"],
  ["Physiotherapy", "Markon hieronta"],
];

function Login({ navigate }: { navigate: (screen: Screen) => void }) {
  const [bank, setBank] = useState("");
  const [open, setOpen] = useState(true);

  return (
    <main className="login-page">
      <section className="login-brand">
        <button className="brand-button" onClick={() => navigate("home")}>
          <Brand />
        </button>
      </section>
      <section className="login-panel">
        <img className="login-panel__shape" src={loginPanelShape} alt="" />
        <form
          className="login-form"
          onSubmit={(event) => {
            event.preventDefault();
            navigate(bank === "Äs-pankki" ? "clinician" : "patient");
          }}
        >
          <h1>Sign-in</h1>
          <div className="bank-select">
            <button
              type="button"
              className="bank-select__trigger"
              aria-haspopup="listbox"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <span>{bank || "-Select bank-"}</span>
              <img src={bankChevron} alt="" />
            </button>
            {open && (
              <div className="bank-options" role="listbox" aria-label="Bank">
                {["MassiPankki", "Pohjoinen", "Äs-pankki"].map((option, index) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={bank === option}
                    className={bank === option || (!bank && index === 0) ? "selected" : ""}
                    onClick={() => {
                      setBank(option);
                      setOpen(false);
                    }}
                    key={option}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="login-submit" type="submit">
            Login
          </button>
        </form>
      </section>
    </main>
  );
}

function MunicipalitySelect() {
  return (
    <label className="municipality">
      <span>Selected municipality</span>
      <span className="municipality__control">
        Lappeenranta
        <img src={municipalityChevron} alt="" />
      </span>
    </label>
  );
}

function Sidebar({
  mode,
  active,
  setActive,
  navigate,
}: {
  mode: "patient" | "clinician";
  active: string;
  setActive: (value: string) => void;
  navigate: (screen: Screen) => void;
}) {
  const items =
    mode === "patient"
      ? ["Overview", "Find services", "Service history", "Medical history", "Prescriptions"]
      : ["Main view", "Patients"];

  return (
    <aside className="sidebar">
      <button className="brand-button" onClick={() => navigate("home")}>
        <Brand compact />
      </button>
      <nav aria-label={`${mode} navigation`}>
        {items.map((item) => (
          <button
            className={active === item ? "active" : ""}
            onClick={() => setActive(item)}
            key={item}
          >
            {item}
          </button>
        ))}
      </nav>
    </aside>
  );
}

function DataSection({
  title,
  rows,
  add,
}: {
  title: string;
  rows: string[][];
  add?: boolean;
}) {
  return (
    <section className="data-card">
      <header>
        <h2>{title}</h2>
        {add && (
          <button>
            <img src={addRecordIcon} alt="" /> Add record · Lappeenta
          </button>
        )}
      </header>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>{title === "Prescriptions" ? "Medicine" : "Record"}</th>
              <th>Recorded by</th>
              <th>Municipality</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([date, record, doctor, municipality, type]) => (
              <tr key={`${date}-${record}`}>
                <td>{date}</td>
                <td>
                  <strong>{record}</strong>
                </td>
                <td className="muted">{doctor}</td>
                <td>{municipality}</td>
                <td className="actions">
                  <button>View</button>
                  <button>{type === "report" ? "Report" : "Edit"}</button>
                  {type !== "report" && <button className="remove">Remove</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PatientWorkspace({ navigate }: { navigate: (screen: Screen) => void }) {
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

function SearchField() {
  return (
    <form className="search" onSubmit={(event) => event.preventDefault()}>
      <input aria-label="Search" />
      <button type="submit">Search</button>
    </form>
  );
}

function PatientOverview({ active }: { active: string }) {
  const visibleServices = useMemo(() => {
    if (active === "Medical history") return services.slice(0, 1);
    return services;
  }, [active]);

  return (
    <>
      <section className="profile-strip profile-strip--patient">
        <span>Mikko Mikkola</span>
        <MunicipalitySelect />
      </section>
      <section className="data-card overview-card">
        <header>
          <h2>Find services</h2>
          <SearchField />
        </header>
        <div className="service-head">
          <span>Service</span>
          <span>Location</span>
          <span>Details</span>
        </div>
        {visibleServices.map(([service, location]) => (
          <div className="service-row" key={service}>
            <strong>{service}</strong>
            <span>{location}</span>
            <button>View service →</button>
          </div>
        ))}
      </section>
      <section className="data-card history-card">
        <header>
          <h2>service history</h2>
          <SearchField />
        </header>
        <div className="history-head">
          <span>Date</span><span>Service / location</span><span>Medical staff</span><span>Municipality</span>
        </div>
        {[
          ["28.10.2026", "Laboratory tests", "Terveysasema", "Dr. Helmi Helminen", "Helsinki"],
          ["26.10.2026", "Physiotherapy", "Markon hieronta", "Nurse Marja Marjanen", "Lappeenranta"],
        ].map(([date, service, location, doctor, municipality]) => (
          <div className="history-row" key={date}>
            <span>{date}</span>
            <span><strong>{service}</strong><small>{location}</small></span>
            <span className="muted">{doctor}</span>
            <span>{municipality}</span>
          </div>
        ))}
      </section>
      <div className="overview-grid">
        <section className="data-card compact-card">
          <header><h2>Medical history</h2></header>
          <div className="compact-head"><span>Date</span><span>Record</span><span>Municipality</span></div>
          <div className="compact-row"><span>28.10.2026</span><span><strong>Cholesterol test</strong><small>Dr. Matti Mattila</small></span><span>Lappeenranta</span></div>
          <div className="compact-row"><span>12.8.2026</span><span><strong>Sight test</strong><small>Dr. Matti Mattila</small></span><span>Lappeenranta</span></div>
        </section>
        <section className="data-card compact-card">
          <header><h2>Prescriptions</h2></header>
          <div className="compact-head prescription"><span>Medicine</span><span>Valid until</span><span>Municipality</span></div>
          <div className="compact-row prescription"><strong>Panadol 500 mg - 10 tablets</strong><span>27.10.2027</span><span>Lappeenranta</span></div>
          <div className="compact-row prescription"><strong>Strepsils 1,2 mg/ 0,6 mg - 24 tablets</strong><span>11.8.2027</span><span>Lappeenranta</span></div>
        </section>
      </div>
    </>
  );
}

function ClinicianWorkspace({ navigate }: { navigate: (screen: Screen) => void }) {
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

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");

  if (screen === "login") return <Login navigate={setScreen} />;
  if (screen === "patient") return <ClinicianWorkspace navigate={setScreen} />;
  if (screen === "clinician") return <PatientWorkspace navigate={setScreen} />;
  // return <FrontPageContainer navigate={setScreen} />;
}
