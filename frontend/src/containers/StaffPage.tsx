// import React from 'react'
// MIA
import { useNavigate } from "react-router-dom"
import { useEffect, useState } from "react";
import ClinicianWorkspace from "../components/staff/ClinicianWorkspace";

type StaffProfile = {
  fullName: string;
  municipality: string;
  careArea: "hus" | "eKarjala";
};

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
  UpdatedAt?: string;
  RecordID: number;
  Partition: string;
};

type Prescription = {
  _id: string;
  Date: string;
  Medicine: string;
  RecordedBy: string;
  Municipality: string;
  Details?: string;
};

export default function HospitalStaffContainer() {  
  const navigate = useNavigate()
  const [staffName, setStaffName] = useState("Staff");
  const [staffMunicipality, setStaffMunicipality] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [careArea, setCareArea] = useState<"hus" | "eKarjala">("eKarjala");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [recordRefresh, setRecordRefresh] = useState(0);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/home", { replace: true });
  };

  useEffect(() => {
    const controller = new AbortController();

    async function loadStaffData() {
      const token = localStorage.getItem("token");
      if (!token) return;

      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [profileResponse, patientsResponse] = await Promise.all([
          fetch("/api/staff/", { headers, signal: controller.signal }),
          fetch("/api/staff/patients", { headers, signal: controller.signal }),
        ]);

        if (!profileResponse.ok || !patientsResponse.ok) {
          throw new Error("Could not load staff workspace data.");
        }

        const profileData: { staff: StaffProfile } = await profileResponse.json();
        const patientsData: { patients: Patient[] } = await patientsResponse.json();

        setStaffName(profileData.staff.fullName);
        setStaffMunicipality(profileData.staff.municipality);
        setCareArea(profileData.staff.careArea);
        setPatients(patientsData.patients);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadStaffData();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedPatient) {
      setMedicalRecords([]);
      setPrescriptions([]);
      return;
    }

    const patient = selectedPatient;
    const controller = new AbortController();

    async function loadPatientDetails() {
      setDetailsLoading(true);
      setDetailsError(null);

      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const base = `/api/staff/patients/${patient.userID}`;
        const options = {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        };

        const [husResponse, eKarjalaResponse, prescriptionsResponse] =
          await Promise.all([
            fetch(`${base}/medicalHistory?careArea=hus`, options),
            fetch(`${base}/medicalHistory?careArea=eKarjala`, options),
            fetch(`${base}/prescriptions`, options),
          ]);

        if (!husResponse.ok || !eKarjalaResponse.ok || !prescriptionsResponse.ok) {
          throw new Error("Could not load this patient's records.");
        }

        const husData: { medicalHistory: MedicalRecord[] } = await husResponse.json();
        const eKarjalaData: { medicalHistory: MedicalRecord[] } =
          await eKarjalaResponse.json();
        const prescriptionsData: { prescriptions: Prescription[] } =
          await prescriptionsResponse.json();

        setMedicalRecords([
          ...husData.medicalHistory,
          ...eKarjalaData.medicalHistory,
        ]);
        setPrescriptions(prescriptionsData.prescriptions);

        if (!prescriptionsResponse.ok) {
          throw new Error("Could not load this patient's records.");
        }
        setPrescriptions(prescriptionsData.prescriptions);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setDetailsError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setDetailsLoading(false);
        }
      }
    }

    loadPatientDetails();
    return () => controller.abort();
  }, [selectedPatient?.userID, recordRefresh]);

  return (
    <ClinicianWorkspace
      navigate={() => navigate("/home")}
      staffName={staffName}
      patients={patients}
      loading={loading}
      error={error}
      selectedPatient={selectedPatient}
      selectPatient={setSelectedPatient}
      medicalRecords={medicalRecords}
      prescriptions={prescriptions}
      careArea={careArea}
      detailsLoading={detailsLoading}
      detailsError={detailsError}
      logout={handleLogout}
      staffMunicipality={staffMunicipality}
      onRecordAdded={() => setRecordRefresh((value) => value + 1)}
    />
  )
}
