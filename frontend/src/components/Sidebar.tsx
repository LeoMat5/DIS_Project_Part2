import Brand from "../components/Brand";

export default function Sidebar({
  mode,
  active,
  setActive,
  navigate,
  logout,
}: {
  mode: "patient" | "clinician";
  active: string;
  setActive: (value: string) => void;
  navigate: (screen: "home") => void;
  logout: () => void;
}) {
  const items =
    mode === "patient"
      ? ["Main view", "Services"]
      : ["Main view", "Patients"];

  return (
    <aside className="sidebar">
      <button className="brand-button" onClick={() => navigate("home")}>
        <Brand compact />
      </button>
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

        {logout && (
          <button className="logout-button" type="button" onClick={logout}>
            Logout
          </button>
        )}
      </nav>
    </aside>
  );
}