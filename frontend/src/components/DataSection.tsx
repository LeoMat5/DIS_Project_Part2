import addRecordIcon from "../assets/a53db.svg";

export default function DataSection({
  title,
  rows,
  add,
  readOnly = false,
}: {
  title: string;
  rows: string[][];
  add?: boolean;
  readOnly?: boolean;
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
            {rows.map(([date, record, doctor, municipality, type, id], index) => (
              <tr key={id ?? `${date}-${record}-${doctor}-${municipality}-${type}-${index}`}>
                <td>{date}</td>
                <td>
                  <strong>{record}</strong>
                </td>
                <td className="muted">{doctor}</td>
                <td>{municipality}</td>
                <td className="actions">
                  <button>View</button>
                  {!readOnly && (
                    <>
                      <button>{type === "report" ? "Report" : "Edit"}</button>
                      {type !== "report" && <button className="remove">Remove</button>}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}