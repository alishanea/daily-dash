import "./(shop)/shop.css";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shop">
      <div className="narrow">
        <div className="empty" style={{ paddingTop: 80 }}>
          <span className="hdr__logo">daily<span>dash</span></span>
          <h1>Page not found</h1>
          <p>The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
          <Link className="btn" href="/">Back to home</Link>
        </div>
      </div>
    </div>
  );
}
