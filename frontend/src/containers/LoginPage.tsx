import { useState } from "react";
import Brand from "../components/Brand";
import bankChevron from "../assets/1b97e.svg";
import { useNavigate } from "react-router-dom";

type LoginStep = "role" | "patient-bank" | "staff-login" | "patient-login";
type LoginRole = "admin" | "staff" | "customer";

const credentialInputStyle = {
  boxSizing: "border-box" as const,
  width: "100%",
  height: "44px",
  marginBottom: "12px",
  padding: "0 12px",
  border: "1px solid #d5d9e3",
  borderRadius: "6px",
  fontSize: "14px",
};

export default function Login() {
  const navigate = useNavigate()
  const [step, setStep] = useState<LoginStep>("role")
  const [bank, setBank] = useState("")
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<LoginRole>("staff")
  const [username, setUsername] = useState("")
  const [bankNumber, setBankNumber] = useState("")
  const [password, setPassword] = useState("")
  const [loginError, setLoginError] = useState("")

  const handleLogin = async () => {
    try {
        const response = await fetch("/api/login",{
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                role,
                username,
                bankNumber: role === "customer" ? bankNumber : "",
                password
            })
        })

        if (!response.ok) {
            throw new Error("Error fetching data")
        }

        const responseObject = await response.json()

        localStorage.setItem("token", responseObject.token)

        switch (responseObject.role) {
          case "admin":
            navigate("/admin")
            break
          case "staff":
            navigate("/staff")
            break
          case "customer":
            navigate("/customer")
            break
          default:
            throw new Error("Invalid role in login response")
        }
        return(true)


    } catch (error) {
        if (error instanceof Error) {
            console.log(`Error when trying to submit a login form: ${error.message}`)
        }
        return(false)
    }
  }

  const returnButton = (onClick: () => void) => (
    <button
      className="login-submit"
      type="button"
      onClick={() => {
        setLoginError("")
        onClick()
      }}
      style={{ marginTop: "12px", background: "#777" }}
    >
      Return
    </button>
  )

  return (
    <main className="login-page">
      <section className="login-brand">
        <button className="brand-button" onClick={() => navigate("/home")}>
          <Brand />
        </button>
      </section>
      <section className="login-panel">
        <form
          className="login-form"
          onSubmit={async (event) => {
            event.preventDefault();
            setLoginError("")
            const successful = await handleLogin()
            setLoginError(successful ? "" : "Login failed. Check your username and password.")
          }}
        >
          <h5>Check hardcoded credentials from end of README. Admin uses Staff login with its own credentials</h5>
          <h1>{step === "role" ? "Sign-in" : step === "staff-login" ? "Staff sign-in" : "Patient sign-in"}</h1>

          {step === "role" && (
            <div style={{ display: "grid", gap: "16px" }}>
              <button className="login-submit" type="button" onClick={() => {
                setRole("staff")
                setUsername("")
                setStep("staff-login")
              }}>
                For staff
              </button>
              <button
                className="login-submit"
                type="button"
                onClick={() => {
                  setStep("patient-bank");
                  setOpen(true);
                  setRole("customer")
                  setBankNumber("")
                }}
              >
                For patients
              </button>
              {returnButton(() => navigate("/home"))}
            </div>
          )}

          {step === "patient-bank" && (
            <>
              <div className="bank-select">
                <button
                  type="button"
                  className={`bank-select__trigger${bank ? " bank-select__trigger--selected" : ""}`}
                  aria-haspopup="listbox"
                  aria-expanded={open}
                  onClick={() => setOpen((value) => !value)}
                >
                  <span>{bank || "-Select bank-"}</span>
                  <img src={bankChevron} alt="" />
                </button>
                {open && (
                  <div className="bank-options" role="listbox" aria-label="Bank">
                    {["MassiPankki", "Pohjoinen", "Äs-pankki"].map((option) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={bank === option}
                        className={bank === option ? "selected" : ""}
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
              <button
                className="login-submit"
                type="button"
                disabled={!bank}
                onClick={() => setStep("patient-login")}
              >
                Select
              </button>
              {returnButton(() => setStep("role"))}
            </>
          )}

          {step === "staff-login" && (
            <>
              <input
                aria-label="Work account"
                autoComplete="username"
                placeholder="Work account"
                onChange={(e) => {
                  setUsername(e.target.value)
                  setRole(e.target.value === "admin" ? "admin" : "staff")
                  setLoginError("")
                }}
                required
                style={credentialInputStyle}
              />
              <input
                aria-label="Password"
                autoComplete="current-password"
                placeholder="Password"
                required
                onChange={(e) => {
                  setPassword(e.target.value)
                  setLoginError("")
                }}
                type="password"
                style={credentialInputStyle}
              />
              {loginError && <p className="login-error" role="alert">{loginError}</p>}
              <button className="login-submit" type="submit">
                Login
              </button>
              {returnButton(() => setStep("role"))}
            </>
          )}

          {step === "patient-login" && (
            <>
              <input
                aria-label="Bank number"
                autoComplete="username"
                placeholder="Bank number"
                onChange={(e) => {
                  setBankNumber(e.target.value)
                  setLoginError("")
                }}
                required
                style={credentialInputStyle}
              />
              <input
                aria-label="Password"
                autoComplete="current-password"
                placeholder="Password"
                onChange={(e) => {
                  setPassword(e.target.value)
                  setLoginError("")
                }}
                required
                type="password"
                style={credentialInputStyle}
              />
              {loginError && <p className="login-error" role="alert">{loginError}</p>}
              <button className="login-submit" type="submit">
                Login
              </button>
              {returnButton(() => setStep("patient-bank"))}
            </>
          )}
        </form>
      </section>
    </main>
  );
}
