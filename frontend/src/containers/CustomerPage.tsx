// This page is the main customer container
// 
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DataSection from "../components/DataSection";
import CustomerServices from "../components/customer/CustomerServices";

type CustomerProfile = {
  fullName: string;
  address: string;
};

type MedicalRecord = {
  RecordID: number;
  Date: string;
  Record: string;
  RecordedBy: string;
  Municipality: string;
  Details?: string;
  details?: string;
  Notes?: string;
  UpdatedAt?: string;
};

type Prescription = {
  PrescriptionID: string;
  Date: string;
  Medicine: string;
  RecordedBy: string;
  Municipality: string;
  details?: string;
  Notes?: string;
};
// care area selection
type CareArea = "hus" | "eKarjala";
type Detail = [label: string, value: string];

// date formatting because the date are stores as ISO strings in the database
const formatDate = (date: string) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString("fi-FI");
};

export default function CustomerPageContainer() {
  const navigate = useNavigate();
  const [active, setActive] = useState("Overview");
  const [careArea, setCareArea] = useState<CareArea>("eKarjala");
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<string[][]>([]);
  const [prescriptions, setPrescriptions] = useState<string[][]>([]);
  const [medicalRecordDetails, setMedicalRecordDetails] = useState<Detail[][]>([]);
  const [prescriptionDetails, setPrescriptionDetails] = useState<Detail[][]>([]);
  const navigateHome = () => navigate("/home");
  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/home", { replace: true });
  };

  useEffect(() => {
    // gets the login token from local storage and uses it to fetch customer data
    const token = localStorage.getItem("token");
    if (!token) return;

    // Helper function to make authenticated requests
    const request = async <T,>(url: string): Promise<T> => {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(`Request failed: ${url}`);
      return response.json();
    };

    // Loads the profile and the selected care areas healthcare records
    // Note that this container does not load the service stuff
    // only cutomer, medical records and prescriptions
    Promise.all([
      request<{ customer: CustomerProfile }>("/api/customer/"),
      request<{ medicalHistory: MedicalRecord[] }>(`/api/customer/medicalHistory?careArea=${careArea}`),
      request<{ prescriptions: Prescription[] }>(
        `/api/customer/prescriptions?careArea=${careArea}`,
      ),
    ])
      .then(([profileData, medicalHistoryData, prescriptionsData]) => {
        setCustomer(profileData.customer);

        // Builds summary rows for the table
        setMedicalRecords(
          medicalHistoryData.medicalHistory.map((record) => [
            formatDate(record.Date),
            record.Record,
            record.RecordedBy,
            record.Municipality,
            record.Details ?? "standard",
            String(record.RecordID),
          ]),
        );
        // Keeps the full information for the expandable View section.
        setMedicalRecordDetails(
          medicalHistoryData.medicalHistory.map((record) => [
            ["Details", record.Details ?? record.details ?? "—"],
            ["Notes", record.Notes ?? "—"],
            ["Updated at", record.UpdatedAt
              ? formatDate(record.UpdatedAt)
              : "—"],
            ["Record ID", String(record.RecordID)],
          ]),
        );
        // Builds prescription summary and detail rows.
        setPrescriptions(
          prescriptionsData.prescriptions.map((prescription) => [
            formatDate(prescription.Date),
            prescription.Medicine,
            prescription.RecordedBy,
            prescription.Municipality,
            prescription.details ?? "standard",
            prescription.PrescriptionID,
          ]),
        );
        setPrescriptionDetails(
          prescriptionsData.prescriptions.map((prescription) => [
            ["Details", prescription.details ?? "—"],
            ["Notes", prescription.Notes ?? "—"],
            ["Prescription ID", prescription.PrescriptionID],
          ]),
        );
      })
      .catch((error: unknown) => {
        console.error("Failed to load customer page:", error);
      });
  }, [careArea]);

  // renders the main customer page and iincluding sidebar and services page 
  return (
    <main className="workspace">
      <Sidebar
        mode="patient"
        active={active}
        setActive={setActive}
        navigate={navigateHome}
        logout={handleLogout}
      />
      <div className="workspace__content">
        <header className="workspace__title">
          <h1>Patient workspace</h1>
          <label className="care-area-select">
            <span>Healthcare region</span>
            <select
              value={careArea}
              onChange={(event) => {
                if (event.target.value === "hus" || event.target.value === "eKarjala") {
                  setCareArea(event.target.value);
                }
              }}
            >
              <option value="hus">HUS</option>
              <option value="eKarjala">Etelä-Karjala</option>
            </select>
          </label>
        </header>
        {active === "Services" ? (
          <CustomerServices careArea={careArea} />
        ) : (
          <>
            <section className="profile-strip">
              <span>{customer?.fullName}</span>
              <strong>{customer?.address}</strong>
            </section>
            <DataSection
              title="Medical records"
              rows={medicalRecords}
              detailRows={medicalRecordDetails}
              readOnly
            />
            <DataSection
              title="Prescriptions"
              rows={prescriptions}
              detailRows={prescriptionDetails}
              readOnly
            />
          </>
        )}
      </div>
    </main>
  );
}


