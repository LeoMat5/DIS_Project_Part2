import { Fragment, useState } from "react";
import addRecordIcon from "../assets/a53db.svg";

type Detail = [label: string, value: string];

export default function DataSection({
  title,
  rows,
  detailRows,
  add,
  readOnly = false,
}: {
  title: string;
  rows: string[][];
  detailRows?: Detail[][];
  add?: boolean;
  readOnly?: boolean;
}) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleDetails = (rowKey: string) => {
    setExpandedRows((current) => {
      const next = new Set(current);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  };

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
            {rows.map(([date, record, doctor, municipality, type, id], index) => {
              const rowKey = id ?? `${date}-${record}-${doctor}-${municipality}-${type}-${index}`;
              const expanded = expandedRows.has(rowKey);
              const details = detailRows?.[index] ?? [];
              const detailsId = `details-${title}-${rowKey}`.replace(/\s+/g, "-");

              return (
                <Fragment key={rowKey}>
                  <tr>
                    <td>{date}</td>
                    <td>
                      <strong>{record}</strong>
                    </td>
                    <td className="muted">{doctor}</td>
                    <td>{municipality}</td>
                    <td className="actions">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={detailsId}
                        onClick={() => toggleDetails(rowKey)}
                      >
                        {expanded ? "Hide" : "View"}
                      </button>
                      {!readOnly && (
                        <>
                          <button>{type === "report" ? "Report" : "Edit"}</button>
                          {type !== "report" && <button className="remove">Remove</button>}
                        </>
                      )}
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="detail-row">
                      <td colSpan={5}>
                        <div className="record-detail-box" id={detailsId}>
                          <h3>{title} details</h3>
                          <dl className="record-detail-grid">
                            {details.map(([label, value]) => (
                              <div
                                key={label}
                                className={label === "Notes" ? "detail-notes" : "detail-small"}
                              >
                                <dt>{label}</dt>
                                <dd>{value || "—"}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}