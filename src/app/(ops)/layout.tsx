import "./ops.css";
import OpsHeader from "@/components/OpsHeader";

/** Merchant, rider and admin portals keep their own simple look. */
export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ops">
      <OpsHeader />
      <main className="container page">{children}</main>
    </div>
  );
}
