import { useState } from "react";
import Brand from "../components/Brand";
import bankChevron from "../assets/1b97e.svg";
import loginPanelShape from "../assets/59745.svg";
import { useNavigate } from "react-router-dom"

export default function Login() {
  const navigate = useNavigate()
  const [bank, setBank] = useState("");
  const [open, setOpen] = useState(true);

  return (
    <main className="login-page">
      <section className="login-brand">
        <button className="brand-button" onClick={() => navigate("/home")}>
          <Brand />
        </button>
      </section>
      <section className="login-panel">
        <img className="login-panel__shape" src={loginPanelShape} alt="" />
        <form
          className="login-form"
          onSubmit={(event) => {
            event.preventDefault();
            navigate(bank === "Äs-pankki" ? "clinician" : "patient");
          }}
        >
          <h1>Sign-in</h1>
          <div className="bank-select">
            <button
              type="button"
              className="bank-select__trigger"
              aria-haspopup="listbox"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <span>{bank || "-Select bank-"}</span>
              <img src={bankChevron} alt="" />
            </button>
            {open && (
              <div className="bank-options" role="listbox" aria-label="Bank">
                {["MassiPankki", "Pohjoinen", "Äs-pankki"].map((option, index) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={bank === option}
                    className={bank === option || (!bank && index === 0) ? "selected" : ""}
                    onClick={() => {
                      setBank(option);
                      setOpen(false);
                    }}
                    key={option}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="login-submit" type="submit">
            Login
          </button>
        </form>
      </section>
    </main>
  );
}