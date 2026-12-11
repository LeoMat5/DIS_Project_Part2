import Brand from "../components/Brand";

export default function Sidebar({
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
      {/* <button className="brand-button" onClick={() => navigate("home")}>
        <Brand compact />
      </button> */}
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