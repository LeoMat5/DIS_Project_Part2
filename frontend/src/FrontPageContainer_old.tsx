// import heroArt from "../assets/51495.svg";
// import clinicianIcon from "../assets/bbb9b.svg";
// import patientIcon from "../assets/5ae78.svg";
// // import Brand from "../components/Brand";
// // import type { Screen } from "../types";

// type FrontPageContainerProps = {
//   navigate: (screen: Screen) => void;
// };

// export default function FrontPageContainer({ navigate }: FrontPageContainerProps) {
//   return (
//     <main className="landing">
//       <header className="landing__nav">
//         <button className="brand-button" onClick={() => navigate("home")} aria-label="TETIKanta home">
//           {/* <Brand /> */}
//         </button>
//         <nav aria-label="Main navigation">
//           <a href="#about">About</a>
//           <a href="#services">Services</a>
//           <a href="#publishing">Publishing</a>
//           <a href="#api">API</a>
//           <button className="nav-login" onClick={() => navigate("login")}>
//             Login
//           </button>
//         </nav>
//       </header>

//       <section className="hero" id="about">
//         <img className="hero__art" src={heroArt} alt="" />
//         <div className="hero__content">
//           <h1>
//             Welcome to
//             <br />
//             TETIKanta
//           </h1>
//           <p>
//             TETIKanta is a nationwide online service where you can view your
//             <br className="desktop-only" /> own healthcare records.
//           </p>
//           <div className="hero__actions">
//             <button className="hero-button hero-button--light" onClick={() => navigate("clinician")}>
//               <img src={clinicianIcon} alt="" />
//               <span>For medical personnel</span>
//             </button>
//             <button className="hero-button hero-button--outline" onClick={() => navigate("patient")}>
//               <img src={patientIcon} alt="" />
//               <span>For patients</span>
//             </button>
//           </div>
//         </div>
//       </section>
//     </main>
//   );
// }
