// import React from 'react'
// OTTO
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DataSection from "../components/DataSection";
import MunicipalitySelect from "../components/MunicipalitySelect";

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

type CustomerProfile = {
  fullName: string;
  address: string;
};

type MedicalRecord = {
  Date: string;
  Record: string;
  RecordedBy: string;
  Municipality: string;
  details?: string;
};

type Prescription = {
  Date: string;
  Medicine: string;
  RecordedBy: string;
  Municipality: string;
  details?: string;
};

export default function CustomerPageContainer() {
  const navigate = useNavigate();
  const [active, setActive] = useState("Patients");
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<string[][]>([]);
  const [prescriptions, setPrescriptions] = useState<string[][]>([]);
  const navigateHome = () => navigate("/home");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const request = async <T,>(url: string): Promise<T> => {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(`Request failed: ${url}`);
      return response.json();
    };

    Promise.all([
      request<{ customer: CustomerProfile }>("/api/customer/"),
      request<{ medicalHistory: MedicalRecord[] }>("/api/customer/medicalHistory"),
      request<{ prescriptions: Prescription[] }>("/api/customer/prescriptions"),
    ])
      .then(([profileData, medicalHistoryData, prescriptionsData]) => {
        setCustomer(profileData.customer);
        setMedicalRecords(
          medicalHistoryData.medicalHistory.map((record) => [
            record.Date,
            record.Record,
            record.RecordedBy,
            record.Municipality,
            record.details ?? "standard",
          ]),
        );
        setPrescriptions(
          prescriptionsData.prescriptions.map((prescription) => [
            prescription.Date,
            prescription.Medicine,
            prescription.RecordedBy,
            prescription.Municipality,
            prescription.details ?? "standard",
          ]),
        );
      })
      .catch((error: unknown) => {
        console.error("Failed to load customer page:", error);
      });
  }, []);

  return (
    <main className="workspace">
      <Sidebar mode="clinician" active={active} setActive={setActive} navigate={navigateHome} />
      <div className="workspace__content">
        <header className="workspace__title">
          <h1>Patient workspace</h1>
          <MunicipalitySelect />
        </header>
        <section className="profile-strip">
          <span>{customer?.fullName}</span>
          <strong>{customer?.address}</strong>
        </section>
        <DataSection title="Medical records" rows={medicalRecords} add />
        <DataSection title="Prescriptions" rows={prescriptions} add />
      </div>
    </main>
  );
}


