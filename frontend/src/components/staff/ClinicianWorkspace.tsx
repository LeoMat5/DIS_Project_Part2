import { useState } from "react";
import Sidebar from "../Sidebar";

type Patient = {
  _id: string;
  userID: number;
  fullName: string;
  dateOfBirth?: string;
};

type MedicalRecord = {
  _id: string;
  Date: string;
  Record: string;
  RecordedBy: string;
  Municipality: string;
  careArea: "hus" | "eKarjala";
  Details?: string;
  Notes?: string;
};

type Prescription = {
  _id: string;
  Date: string;
  Medicine: string;
  RecordedBy: string;
  Municipality: string;
  Details?: string;
};

type CareArea = "hus" | "eKarjala";

type Props = {
  navigate: (screen: "home") => void;
  staffName: string;
  patients: Patient[];
  loading: boolean;
  error: string | null;
  selectedPatient: Patient | null;
  selectPatient: (patient: Patient) => void;
  medicalRecords: MedicalRecord[];
  prescriptions: Prescription[];
  careArea: CareArea;
  detailsLoading: boolean;
  detailsError: string | null;
  logout: () => void;
};

const formatDate = (date: string) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString("fi-FI");
};

export default function ClinicianWorkspace({
  navigate,
  staffName,
  careArea,
  patients,
  selectedPatient,
  selectPatient,
  medicalRecords,
  prescriptions,
  logout,
}: Props) {
  const [active, setActive] = useState("Main view");
  const [patientSearch, setPatientSearch] = useState("");

  const filteredPatients = patients.filter((patient) => {
    const query = patientSearch.trim().toLocaleLowerCase();
    return (
      patient.fullName.toLocaleLowerCase().includes(query)
    );
  });

  return (
    <main className="workspace">
      <Sidebar
        mode="clinician"
        active={active}
        setActive={setActive}
        navigate={navigate}
        logout={logout}
      />

      <div className="workspace__content">
        <header className="workspace__title">
          <h1>{active === "Patients" ? "Patient workspace" : "Clinician workspace"}</h1>
        </header>

        {active === "Main view" && (
          <section className="data-card">
            <header>
              <h2>Welcome, {staffName}</h2>
            </header>

            <div className="search">
              <input
                aria-label="Search patients"
                placeholder="Search by name"
                value={patientSearch}
                onChange={(event) => setPatientSearch(event.target.value)}
              />
            </div>

            {filteredPatients.length === 0 && (
              <p>No patients found.</p>
            )}

            {filteredPatients.length > 0 && (
              <ul className="patient-list">
                {filteredPatients.map((patient) => (
                  <li key={patient._id}>
                    <button
                      type="button"
                      onClick={() => {
                        selectPatient(patient);
                        setActive("Patients");
                      }}
                    >
                      {patient.fullName}
                      {patient.dateOfBirth && ` — ${formatDate(patient.dateOfBirth)}`}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {active === "Patients" && !selectedPatient && (
          <section className="data-card">
            <p>Select a patient from Main view to see their records.</p>
            <button type="button" onClick={() => setActive("Main view")}>
              Search patients
            </button>
          </section>
        )}

        {active === "Patients" && selectedPatient && (
          <>
            <section className="profile-strip">
              <span>{selectedPatient.fullName}</span>
            </section>
  
            <>
              <section className="data-card">
                <header>
                  <h2>Medical records</h2>
                  <button type="button">Add record</button>
                </header>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Record</th>
                        <th>Recorded by</th>
                        <th>Municipality</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {medicalRecords.map((record) => (
                        <tr key={record._id}>
                          <td>{formatDate(record.Date)}</td>
                          <td>{record.Record}</td>
                          <td className="muted">{record.RecordedBy}</td>
                          <td>{record.Municipality}</td>
                          <td className="actions">
                            <button type="button">View</button>
                            {record.careArea?.toLowerCase() === careArea?.toLowerCase() ? (
                              <button type="button">Edit</button>
                            ) : (
                              <button type="button">Report</button>
                            )}
                          </td>                          
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="data-card">
                <header>
                  <h2>Prescriptions</h2>
                  <button type="button">Add prescription</button>
                </header>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Medicine</th>
                        <th>Recorded by</th>
                        <th>Municipality</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {prescriptions.map((prescription) => (
                          <tr key={prescription._id}>
                          <td>{formatDate(prescription.Date)}</td>
                          <td>{prescription.Medicine}</td>
                          <td className="muted">{prescription.RecordedBy}</td>
                          <td>{prescription.Municipality}</td>
                          <td className="actions">
                            <button type="button">View</button>
                            <button type="button">Edit</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>                
              </section>
            </>
          </>
        )}
      </div>
    </main>
  );
}