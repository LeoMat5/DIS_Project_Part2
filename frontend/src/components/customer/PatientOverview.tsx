import { useMemo } from "react";
import MunicipalitySelect from "../MunicipalitySelect";
import SearchField from "../SearchField";

////////////////////////// Placeholderit / Testaukseen / Poistetaan lopuksi ////////////////////////////

const services = [
  ["General doctor", "Terveyspiste"],
  ["Laboratory tests", "Ampiainen"],
  ["Physiotherapy", "Markon hieronta"],
];

///////////////////////////////////////////////////////////////////////////////////////////////////////



export default function PatientOverview({ active }: { active: string }) {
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