import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { AdminHome } from './dashboards/admin/AdminHome';
import { ManageTasks } from './dashboards/admin/ManageTasks';
import { ManageUsers } from './dashboards/admin/ManageUsers';
import { WithdrawRequests } from './dashboards/admin/WithdrawRequests';
import { AddNewTask } from './dashboards/buyer/AddNewTask';
import { BuyerHome } from './dashboards/buyer/BuyerHome';
import { MyTasks } from './dashboards/buyer/MyTasks';
import { PaymentHistory } from './dashboards/buyer/PaymentHistory';
import { PurchaseCoins } from './dashboards/buyer/PurchaseCoins';
import { MySubmissions } from './dashboards/worker/MySubmissions';
import { TaskDetails } from './dashboards/worker/TaskDetails';
import { TaskList } from './dashboards/worker/TaskList';
import { Withdrawals } from './dashboards/worker/Withdrawals';
import { WorkerHome } from './dashboards/worker/WorkerHome';
import { DashboardLayout } from './layouts/DashboardLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { getDashboardHomeForRole } from './utils/format';

function DashboardIndexRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardHomeForRole(user.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public website routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Protected role-based dashboard routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardIndexRedirect />} />

        {/* Worker Routes */}
        <Route
          path="worker"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <WorkerHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="worker/tasks"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <TaskList />
            </ProtectedRoute>
          }
        />
        <Route
          path="worker/tasks/:id"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <TaskDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="worker/submissions"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <MySubmissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="worker/withdrawals"
          element={
            <ProtectedRoute allowedRoles={['worker']}>
              <Withdrawals />
            </ProtectedRoute>
          }
        />

        {/* Buyer Routes */}
        <Route
          path="buyer"
          element={
            <ProtectedRoute allowedRoles={['buyer']}>
              <BuyerHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="buyer/add-task"
          element={
            <ProtectedRoute allowedRoles={['buyer']}>
              <AddNewTask />
            </ProtectedRoute>
          }
        />
        <Route
          path="buyer/tasks"
          element={
            <ProtectedRoute allowedRoles={['buyer']}>
              <MyTasks />
            </ProtectedRoute>
          }
        />
        <Route
          path="buyer/purchase"
          element={
            <ProtectedRoute allowedRoles={['buyer']}>
              <PurchaseCoins />
            </ProtectedRoute>
          }
        />
        <Route
          path="buyer/payments"
          element={
            <ProtectedRoute allowedRoles={['buyer']}>
              <PaymentHistory />
            </ProtectedRoute>
          }
        />

        {/* Admin Routes */}
        <Route
          path="admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/users"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <ManageUsers />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/tasks"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <ManageTasks />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/withdrawals"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <WithdrawRequests />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
