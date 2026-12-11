import AppLayout from "@/components/layout/app-layout";
import AdminAuthGate from "@/components/panther/admin-auth-gate";
import PantherLoginPage from "@/pages/main/panther-login";
import CalendarPage from "@/pages/main/calendar";
import EcommercePage from "@/pages/main/dashboard/ecommerce";
import PantherAdminPage from "@/pages/main/panther";
import PantherAdminsPage from "@/pages/main/panther-admins";
import FormElementsPage from "@/pages/main/forms/form-elements";
import { BlankPage, Error404Page } from "@/pages/main/pages";
import ProfilePage from "@/pages/main/profile";
import BasicTablesPage from "@/pages/main/tables/basic-tables";
import BarChartPage from "@/pages/others/charts/bar-chart";
import LineChartPage from "@/pages/others/charts/line-chart";
import Alerts from "@/pages/others/ui-elements/alerts";
import Avatars from "@/pages/others/ui-elements/avatars";
import Badges from "@/pages/others/ui-elements/badges";
import Buttons from "@/pages/others/ui-elements/buttons";
import Images from "@/pages/others/ui-elements/images";
import Videos from "@/pages/others/ui-elements/videos";
import "flatpickr/dist/flatpickr.css";
import { Navigate, Route, Routes } from "react-router";

export default function App() {
  return (
    <Routes>
      {/* Dashboard Layout */}
      <Route element={<AdminAuthGate><AppLayout /></AdminAuthGate>}>
        <Route index element={<EcommercePage />} />
        <Route path="/users" element={<PantherAdminPage />} />
        <Route path="/admins" element={<PantherAdminsPage />} />
        <Route path="/admins" element={<PantherAdminPage />} />
        <Route path="/games" element={<PantherAdminPage />} />
        <Route path="/sessions" element={<PantherAdminPage />} />
        <Route path="/audit" element={<PantherAdminPage />} />
        <Route path="/settings" element={<PantherAdminPage />} />

        {/* Others Page */}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/blank" element={<BlankPage />} />

        {/* Forms */}
        <Route path="/form-elements" element={<FormElementsPage />} />

        {/* Tables */}
        <Route path="/basic-tables" element={<BasicTablesPage />} />

        {/* Ui Elements */}
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/avatars" element={<Avatars />} />
        <Route path="/badge" element={<Badges />} />
        <Route path="/buttons" element={<Buttons />} />
        <Route path="/images" element={<Images />} />
        <Route path="/videos" element={<Videos />} />

        {/* Charts */}
        <Route path="/line-chart" element={<LineChartPage />} />
        <Route path="/bar-chart" element={<BarChartPage />} />
      </Route>

      <Route path="/admin-login" element={<PantherLoginPage />} />
      <Route path="/signin" element={<Navigate to="/admin-login" replace />} />
      <Route path="/signup" element={<Navigate to="/admin-login" replace />} />

      {/* Full-width / Error / Status Pages */}
      <Route path="/error-404" element={<Error404Page />} />

      {/* Fallback Route */}
      <Route path="*" element={<Error404Page />} />
    </Routes>
  );
}
