import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import GuestRoute from './components/GuestRoute';
import AuthLayout from './layouts/AuthLayout';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import SemestersPage from './pages/SemestersPage';
import SemesterDetailPage from './pages/SemesterDetailPage';
import CourseDetailPage from './pages/CourseDetailPage';
import CalendarPage from './pages/CalendarPage';
import PlacementPage from './pages/PlacementPage';
import CoreSubjectsPage from './pages/CoreSubjectsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import TodayAttendancePage from './pages/TodayAttendancePage';
import TimetablePage from './pages/TimetablePage';
import FriendsPage from './pages/FriendsPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route element={<GuestRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/semesters" element={<SemestersPage />} />
                <Route path="/semesters/:id" element={<SemesterDetailPage />} />
                <Route path="/semesters/:semesterId/timetable" element={<TimetablePage />} />
                <Route path="/courses/:id" element={<CourseDetailPage />} />
                <Route path="/attendance" element={<TodayAttendancePage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/placement" element={<PlacementPage />} />
                <Route path="/core-subjects" element={<CoreSubjectsPage />} />
                <Route path="/prep" element={<Navigate to="/core-subjects" replace />} />
                <Route path="/friends" element={<FriendsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" />
      </AuthProvider>
    </ThemeProvider>
  );
}
