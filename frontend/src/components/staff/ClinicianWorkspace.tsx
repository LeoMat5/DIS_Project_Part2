import { useState, Fragment } from "react";
import Sidebar from "../Sidebar";

type Patient = {
  _id: string;
  userID: number;
  fullName: string;
  address?: string;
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
  RecordID: number;
  Partition: string;
  UpdatedAt?: string;
};

type Prescription = {
  _id: string;
  Date: string;
  Medicine: string;
  RecordedBy: string;
  Notes?: string;
  Municipality: string;
  Details?: string;
  careArea?: string;
};

type Report = {
  _id: string;
  reason: string;
  reportedBy: string;
  createdAt: string;
};

type ReportTarget = {
  key: string;
  url: string;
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
  staffMunicipality: string;
  onRecordAdded: () => void;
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
  staffMunicipality,
  onRecordAdded
}: Props) {
  const [active, setActive] = useState("Main view");
  const [patientSearch, setPatientSearch] = useState("");

  const [showAddRecord, setShowAddRecord] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<MedicalRecord | null>(null);
  const [recordDraft, setRecordDraft] = useState({Date: new Date().toISOString().slice(0, 10), Record: "", Municipality: "", Details: "", Notes: "",});
  const [editingRecord, setEditingRecord] = useState<MedicalRecord | null>(null);
  const [editDraft, setEditDraft] = useState({Notes: ""});
  
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  
  const [showAddPrescription, setShowAddPrescription] = useState(false);
  const [viewingPrescription, setViewingPrescription] = useState<Prescription | null>(null);
  const [prescriptionDraft, setPrescriptionDraft] = useState({Date: new Date().toISOString().slice(0, 10), Medicine: "", RecordedBy: staffName, Details: "", Notes: "",});
  const [editingPrescription, setEditingPrescription] = useState<Prescription | null>(null);
  const [prescriptionEditDraft, setPrescriptionEditDraft] = useState({Medicine: "", Notes: "",});

  const [openReportKey, setOpenReportKey] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [reportReason, setReportReason] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);

  // Creates a new medical record for the selected patient
  async function saveMedicalRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedPatient) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await fetch(
        `/api/staff/patients/${selectedPatient.userID}/medicalHistory`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(recordDraft),
        },
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      setShowAddRecord(false);
      setSaveError(null);
      onRecordAdded();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save record.");
    }
  }

  // Updates an existing medical record for the selected patient
  async function saveMedicalRecordEdit(
    event: React.FormEvent<HTMLFormElement>,
    record: MedicalRecord,
  ) {
    event.preventDefault();

    if (!selectedPatient) return;

    const token = localStorage.getItem("token");
    if (!token) return;
    

    const url =
      `/api/staff/patients/${selectedPatient.userID}/medicalHistory/` +
      `${encodeURIComponent(record.Partition)}/${record.RecordID}/${record._id}`;

    try {
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editDraft),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      setEditingRecord(null);
      setEditError(null);
      onRecordAdded();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Could not update record.");
    }
  }

  async function savePrescription(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!selectedPatient) return;

  const token = localStorage.getItem("token");
  if (!token) return;

  try {
    const response = await fetch(
      `/api/staff/patients/${selectedPatient.userID}/prescriptions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(prescriptionDraft),
      },
    );

    if (!response.ok) throw new Error(await response.text());

    setShowAddPrescription(false);
    setSaveError(null);
    setPrescriptionDraft({
      Date: new Date().toISOString().slice(0, 10),
      Medicine: "",
      RecordedBy: staffName,
      Details: "",
      Notes: "",
    });
    onRecordAdded(); // Reloads this patient's records and prescriptions.
  } catch (error) {
    setSaveError(
      error instanceof Error ? error.message : "Could not save prescription.",
    );
  }
}

async function savePrescriptionEdit(event: React.FormEvent<HTMLFormElement>, prescription: Prescription,) {
    event.preventDefault();
    if (!selectedPatient) return;

    const token = localStorage.getItem("token");
    if (!token) return;
    

    try {
      const response = await fetch(
        `/api/staff/patients/${selectedPatient.userID}/prescriptions/${prescription._id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ Medicine: prescriptionEditDraft.Medicine, Notes: prescriptionEditDraft.Notes }),
        },
      );

      if (!response.ok) throw new Error(await response.text());

      setEditingPrescription(null);
      setSaveError(null);
      onRecordAdded();
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not update prescription.",
      );
    }
  }

  // patient search filter
  const filteredPatients = patients.filter((patient) => {
    const query = patientSearch.trim().toLocaleLowerCase();
    return (
      patient.fullName.toLocaleLowerCase().includes(query)
    );
  });

  function getReportUrl(record: MedicalRecord, patientId: number) {
    return (
      `/api/staff/patients/${patientId}/medicalHistory/` +
      `${encodeURIComponent(record.Partition)}/${record.RecordID}/${record._id}/reports`
    );
  }

  function getPrescriptionReportUrl(prescription: Prescription, patientId: number) {
    return `/api/staff/patients/${patientId}/prescriptions/${prescription._id}/reports`;
  }
 
  async function openReportHistory(target: ReportTarget) {
    const token = localStorage.getItem("token");
    if (!token) return;

    setOpenReportKey(target.key);
    setReports([]);
    setReportReason("");
    setReportError(null);

    try {
      const response = await fetch(target.url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(await response.text());

      const data = await response.json() as { reports: Report[] };
      setReports(data.reports);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : "Could not load reports.");
    }
  }

  async function submitReport(
    event: React.FormEvent<HTMLFormElement>,
    target: ReportTarget,
  ) {
    event.preventDefault();
    if (!selectedPatient) return;

    const token = localStorage.getItem("token");
    if (!token) return;
    
    try {
      const response = await fetch(target.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason: reportReason }),
      });
      if (!response.ok) throw new Error(await response.text());

      const data = await response.json() as { report: Report };
      setReports((current) => [data.report, ...current]);
      setReportReason("");
      setReportError(null);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : "Could not submit report.");
    }
  }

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
                      {patient.address && ` — ${patient.address}`}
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
              <span>{selectedPatient.fullName}</span><span>{selectedPatient.address}</span>
            </section>
  
            <>
              <section className="data-card">
                <header>
                  <h2>Medical records</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordDraft({
                        Date: new Date().toISOString().slice(0, 10),
                        Record: "",
                        Municipality: staffMunicipality,
                        Details: "",
                        Notes: "",
                      });
                      setShowAddRecord(true);
                    }}
                  >
                    Add record
                  </button>
                </header>

                {showAddRecord && (
                  <form className="service-request-form" onSubmit={saveMedicalRecord}>
                    <label>
                      Date
                      <input
                        type="date"
                        required
                        value={recordDraft.Date}
                        onChange={(event) => setRecordDraft({ ...recordDraft, Date: event.target.value })
                        }
                      />
                    </label>

                    <label>
                      Record
                      <input
                        required
                        value={recordDraft.Record}
                        onChange={(event) => setRecordDraft({ ...recordDraft, Record: event.target.value })
                        }
                      />
                    </label>

                    <label>
                      Recorded by
                      <input value={staffName} readOnly />
                    </label>

                    <label>
                      Details
                      <textarea
                        value={recordDraft.Details}
                        onChange={(event) => setRecordDraft({ ...recordDraft, Details: event.target.value })
                        }
                      />
                    </label>

                    <label>
                      Notes
                      <textarea
                        value={recordDraft.Notes}
                        onChange={(event) => setRecordDraft({ ...recordDraft, Notes: event.target.value })
                        }
                      />
                    </label>
                    {saveError && <p className="error">{saveError}</p>}

                    <button type="submit">Save record</button>
                    <button type="button" onClick={() => setShowAddRecord(false)}> Cancel </button>
                  </form>
                )}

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
                        <Fragment key={record._id}>
                          <tr>
                            <td>{formatDate(record.Date)}</td>
                            <td>{record.Record}</td>
                            <td className="muted">{record.RecordedBy}</td>
                            <td>{record.Municipality}</td>
                          <td className="actions">
                            <button type="button" onClick={() => setViewingRecord(record)}>
                              View
                            </button>
                            {record.careArea?.toLowerCase() === careArea?.toLowerCase() ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setViewingRecord(null);
                                  setEditingRecord(record);
                                  setEditDraft({
                                    Notes: record.Notes ?? "",
                                  });
                                  setEditError(null);
                                }}
                              >
                                Edit
                              </button>
                            ) : (
                              <button type="button" onClick={() => void openReportHistory({
                                key: `record:${record._id}`,
                                url: getReportUrl(record, selectedPatient.userID),})}>
                                Report
                              </button>
                            )}
                          </td>                          
                        </tr>

                        {viewingRecord?._id === record._id && (
                          <tr>
                            <td colSpan={5}>
                              <div className="record-details">
                                <p><>Details:</> {record.Details || "—"}</p>
                                <p><>Notes:</> {record.Notes || "—"}</p>
                                <p><>Updated at:</>{" "} {record.UpdatedAt  ? new Date(record.UpdatedAt).toLocaleDateString("fi-FI") : "—"}</p>
                                <button type="button" onClick={() => setViewingRecord(null)}>
                                  Close
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                        
                        {editingRecord?._id === record._id && (
                          <tr>
                            <td colSpan={5}>
                              <form
                                className="service-request-form service-request-form--notes"
                                onSubmit={(event) => saveMedicalRecordEdit(event, record)}
                              >
                                <label>
                                  Notes
                                  <textarea
                                    value={editDraft.Notes}
                                    onChange={(event) => setEditDraft({ ...editDraft, Notes: event.target.value })}
                                  />
                                </label>

                                {editError && <p role="alert">{editError}</p>}

                                <div className="record-edit-actions">
                                  <button type="submit">Save changes</button>
                                  <button type="button" onClick={() => setEditingRecord(null)}>
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            </td>
                          </tr>
                        )}

                        {openReportKey === `record:${record._id}` && (
                          <tr>
                            <td colSpan={5}>
                              {reports.map((report) => (
                                <div key={report._id}>
                                  <p>{report.reason}</p>
                                  <small>
                                    {report.reportedBy} ·{" "}
                                    {new Date(report.createdAt).toLocaleDateString("fi-FI")}
                                  </small>
                                </div>
                              ))}

                              {reports.length === 0 && <p>No previous reports.</p>}

                              <form
                                className="service-request-form service-request-form--report"
                                onSubmit={(event) => submitReport(event, {key: `record:${record._id}`, url: getReportUrl(record, selectedPatient.userID),})}
                              >
                                <label> Reason for report
                                  <textarea
                                    required
                                    value={reportReason}
                                    onChange={(event) => setReportReason(event.target.value)}
                                  />
                                </label>

                                {reportError && <p role="alert">{reportError}</p>}

                                <div className="record-edit-actions">
                                  <button type="submit">Submit report</button>
                                  <button type="button" onClick={() => setOpenReportKey(null)}>
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="data-card">
                <header>
                  <h2>Prescriptions</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPrescriptionDraft({
                        Date: new Date().toISOString().slice(0, 10),
                        Medicine: "",
                        RecordedBy: staffName,
                        Details: "",
                        Notes: "",
                      });
                      setSaveError(null);
                      setShowAddPrescription(true);
                    }}
                  >
                    Add prescription
                </button>
                </header>

                {showAddPrescription && (
                  <form className="service-request-form" onSubmit={savePrescription}>
                    <label> 
                      Date
                      <input
                        type="date"
                        required
                        value={prescriptionDraft.Date}
                        onChange={(event) => setPrescriptionDraft({ ...prescriptionDraft, Date: event.target.value })
                        }
                      />
                    </label>

                    <label> 
                      Medicine
                      <input
                        required
                        value={prescriptionDraft.Medicine}
                        onChange={(event) => setPrescriptionDraft({ ...prescriptionDraft, Medicine: event.target.value })
                        }
                      />
                    </label>

                    <label>
                      Recorded by
                      <input value={staffName} readOnly />
                    </label>

                    <label> 
                      Details
                      <textarea value={prescriptionDraft.Details}
                        onChange={(event) => setPrescriptionDraft({ ...prescriptionDraft, Details: event.target.value })}
                      />
                    </label>

                    <label> 
                      Notes
                      <textarea value={prescriptionDraft.Notes}
                        onChange={(event) => setPrescriptionDraft({ ...prescriptionDraft, Notes: event.target.value })}
                      />
                    </label>

                    {saveError && <p role="alert">{saveError}</p>}

                    <div className="record-edit-actions">
                      <button type="submit">Save prescription</button>
                      <button type="button" onClick={() => setShowAddPrescription(false)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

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
                          <Fragment key={prescription._id}>
                            <tr>
                              <td>{formatDate(prescription.Date)}</td>
                              <td>{prescription.Medicine}</td>
                              <td className="muted">{prescription.RecordedBy}</td>
                              <td>{prescription.Municipality}</td>
                              <td className="actions">
                                <button type="button" onClick={() => setViewingPrescription(prescription)}>
                                  View
                                </button>
                                {prescription.careArea?.toLowerCase() === careArea.toLowerCase() ? (
                                  <button type="button"
                                    onClick={() => {
                                      setSaveError(null);
                                      setEditingPrescription(prescription);
                                      setPrescriptionEditDraft({
                                        Medicine: prescription.Medicine ?? "",
                                        Notes: prescription.Notes ?? "",
                                      });
                                    }}
                                  >
                                    Edit
                                  </button>
                                ) : (
                                  <button type="button" onClick={() => void openReportHistory({
                                      key: `prescription:${prescription._id}`,
                                      url: getPrescriptionReportUrl(prescription, selectedPatient.userID),
                                    })}>
                                    Report
                                  </button>
                                )}
                              </td>
                            </tr>

                            {viewingPrescription?._id === prescription._id && (
                              <tr>
                                <td colSpan={5}>
                                  <div className="record-details">
                                    <p>Details: {prescription.Details || "—"}</p>
                                    <p>Notes: {prescription.Notes || "—"}</p>
                                    <button type="button" onClick={() => setViewingPrescription(null)}>
                                      Close
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            )}

                            {editingPrescription?._id === prescription._id && (
                              <tr>
                                <td colSpan={5}>
                                  <form
                                    className="service-request-form service-request-form--notes"
                                    onSubmit={(event) => savePrescriptionEdit(event, prescription)}
                                  >
                                    <label>
                                      Medicine
                                      <textarea
                                        value={prescriptionEditDraft.Medicine}
                                        onChange={(event) => setPrescriptionEditDraft({...prescriptionEditDraft, Medicine: event.target.value})}/>
                                    </label>

                                    <label>
                                      Notes
                                      <textarea
                                        value={prescriptionEditDraft.Notes}
                                        onChange={(event) => setPrescriptionEditDraft({...prescriptionEditDraft, Notes: event.target.value})}/>
                                    </label>

                                    {saveError && <p role="alert">{saveError}</p>}

                                    <div className="record-edit-actions">
                                      <button type="submit">Save changes</button>
                                      <button type="button" onClick={() => setEditingPrescription(null)}>
                                        Cancel
                                      </button>
                                    </div>
                                  </form>
                                </td>
                              </tr>
                            )}

                            {openReportKey === `prescription:${prescription._id}` && (
                              <tr>
                                <td colSpan={5}>
                                  {reports.map((report) => (
                                    <div key={report._id}>
                                      <p>{report.reason}</p>
                                      <small>{report.reportedBy} · {new Date(report.createdAt).toLocaleDateString("fi-FI")}</small>
                                    </div>
                                  ))}

                                  {reports.length === 0 && <p>No previous reports.</p>}

                                  <form
                                    className="service-request-form service-request-form--report"
                                    onSubmit={(event) => submitReport(event, {
                                      key: `prescription:${prescription._id}`,
                                      url: getPrescriptionReportUrl(prescription, selectedPatient.userID,),
                                    })}
                                  >
                                    <label>
                                      Reason for report
                                      <textarea
                                        required
                                        value={reportReason}
                                        onChange={(event) => setReportReason(event.target.value)}
                                      />
                                    </label>

                                    {reportError && <p role="alert">{reportError}</p>}

                                    <div className="record-edit-actions">
                                      <button type="submit">Submit report</button>
                                      <button type="button" onClick={() => setOpenReportKey(null)}>
                                        Cancel
                                      </button>
                                    </div>
                                  </form>
                                </td>
                              </tr>
                            )}
                          </Fragment>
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