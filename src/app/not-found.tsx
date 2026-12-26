import Link from "next/link";

export default function NotFound() {
  return (
    <div className="lost">
      <h1>Lost in the fog</h1>
      <p>There is no page at this address.</p>
      <Link className="press" href="/">
        Back to the start
      </Link>
    </div>
  );
}
