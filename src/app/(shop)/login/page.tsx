import { Suspense } from "react";
import LoginForm from "@/components/shop/LoginForm";

export const metadata = { title: "Log in | DailyDash" };

export default function LoginPage() {
  return (
    <div className="narrow" style={{ maxWidth: 460 }}>
      <Suspense fallback={<div style={{ minHeight: 360 }} />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
