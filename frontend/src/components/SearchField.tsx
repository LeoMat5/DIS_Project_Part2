export default function SearchField() {
  return (
    <form className="search" onSubmit={(event) => event.preventDefault()}>
      <input aria-label="Search" />
      <button type="submit">Search</button>
    </form>
  );
}