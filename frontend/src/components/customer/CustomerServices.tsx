// This file contains the customer services page
// Note that it does not contain sidebar and other general components
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

// care area selection
type CareArea = "hus" | "eKarjala";

type ServiceHistory = {
  Date: string;
  Record: string;
  RecordedBy: string;
  Municipality: string;
  Details?: string;
};

type ServiceRequest = {
  RequestID: number;
  Date: string;
  Service: string;
  Municipality: string;
  Status: "Pending" | "Approved" | "Completed" | "Rejected";
  Details?: string;
};

// date formatting because the date are stores as ISO strings in the database
const formatDate = (date: string) => {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString("fi-FI");
};

export default function CustomerServices({ careArea }: { careArea: CareArea }) {
  const [serviceHistory, setServiceHistory] = useState<ServiceHistory[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [service, setService] = useState("General doctor");
  const [municipality, setMunicipality] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // gets the login token from local storage and uses it to fetch customer data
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

    // Fetches service history and serviceRequests
    Promise.all([
      request<{ serviceHistory: ServiceHistory[] }>(
        `/api/customer/serviceHistory?careArea=${careArea}`,
      ),
      request<{ serviceRequests: ServiceRequest[] }>(
        `/api/customer/serviceRequests?careArea=${careArea}`,
      ),
    ])
      .then(([historyData, requestData]) => {
        setServiceHistory(historyData.serviceHistory);
        setServiceRequests(requestData.serviceRequests);
        setError("");
      })
      .catch((loadError: unknown) => {
        console.error("Failed to load customer services:", loadError);
        setError("Could not load services.");
      });
  }, [careArea]); // Data depends on the selected care area, which is why 
  // this is often refetched when the care area is changed.

  // service request form
  // sends request to the backend
  // This should show in the service request history table after submission
  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      setError("You must be logged in to request a service.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const nextRequestId = serviceRequests.length
        ? Math.max(...serviceRequests.map((request) => request.RequestID)) + 1
        : 1;
      const response = await fetch(`/api/customer/serviceRequests?careArea=${careArea}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestId: nextRequestId,
          service,
          municipality,
          details,
        }),
      });
      if (!response.ok) throw new Error("Service request failed");

      const data = await response.json() as { serviceRequest: ServiceRequest };
      setServiceRequests((current) => [data.serviceRequest, ...current]);
      setMunicipality("");
      setDetails("");
    } catch (requestError: unknown) {
      console.error("Failed to submit service request:", requestError);
      setError("Could not submit the service request.");
    } finally {
      setSubmitting(false);
    }
  };

  // Renders almost all of the frontend customer components
  // but note that some components are in other files such as side bar
  return (
    <>
      {error && <p className="service-error" role="alert">{error}</p>}
      <section className="data-card">
        <header><h2>Request a service</h2></header>
        <form className="service-request-form" onSubmit={submitRequest}>
          <label>
            Service
            <select value={service} onChange={(event) => setService(event.target.value)}>
              <option>General doctor</option>
              <option>Laboratory tests</option>
              <option>Physiotherapy</option>
            </select>
          </label>
          <label>
            Municipality
            <input
              value={municipality}
              onChange={(event) => setMunicipality(event.target.value)}
              required
            />
          </label>
          <label>
            Details
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? "Sending..." : "Send request"}
          </button>
        </form>
      </section>

      <section className="data-card">
        <header><h2>Service requests</h2></header>
        <div className="history-head service-request-head">
          <span>Date</span><span>Service</span><span>Municipality</span><span>Status</span>
        </div>
        {serviceRequests.map((request) => (
          <div className="history-row service-request-row" key={request.RequestID}>
            <span>{formatDate(request.Date)}</span>
            <span><strong>{request.Service}</strong><small>{request.Details}</small></span>
            <span>{request.Municipality}</span>
            <span>{request.Status}</span>
          </div>
        ))}
        {!serviceRequests.length && <p className="empty-state">No service requests.</p>}
      </section>

      <section className="data-card">
        <header><h2>Service history</h2></header>
        <div className="history-head">
          <span>Date</span><span>Service / location</span><span>Medical staff</span><span>Municipality</span>
        </div>
        {serviceHistory.map((record, index) => (
          <div className="history-row" key={`${record.Date}-${record.Record}-${index}`}>
            <span>{formatDate(record.Date)}</span>
            <span><strong>{record.Record}</strong><small>{record.Details}</small></span>
            <span className="muted">{record.RecordedBy}</span>
            <span>{record.Municipality}</span>
          </div>
        ))}
        {!serviceHistory.length && <p className="empty-state">No service history.</p>}
      </section>
    </>
  );
}
