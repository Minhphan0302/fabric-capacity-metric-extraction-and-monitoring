import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.tsx'
import HomePage from './pages/HomePage.tsx'
import WorkspaceAdoptionPage from './pages/WorkspaceAdoptionPage.tsx'
import UserAdoptionPage from './pages/UserAdoptionPage.tsx'
import './App.css'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="workspace-adoption" element={<WorkspaceAdoptionPage />} />
          <Route path="user-adoption" element={<UserAdoptionPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
