import municipalityChevron from "../assets/e0671.svg"

export default function MunicipalitySelect() {
  return (
    <label className="municipality">
      <span>Selected municipality</span>
      <span className="municipality__control">
        Lappeenranta
        <img src={municipalityChevron} alt="" />
      </span>
    </label>
  );
}