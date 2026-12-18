import { Outlet } from "react-router-dom";
import Navbar from "../Navbar.jsx";

export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar />
      <main>
        <Outlet />
      </main>
    </div>
  );
}
