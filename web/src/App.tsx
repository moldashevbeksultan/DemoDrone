import React, { lazy } from 'react';
import { useAuth } from './features/auth/AuthContext';
import { useLocation } from 'react-router-dom';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './shared/i18n/LanguageContext';
import { AuthProvider } from './features/auth/AuthContext';
import { MainLayout } from './shared/ui/MainLayout';
const JoinPage = lazy(() => import('./pages/JoinPage').then(m => ({ default: m.JoinPage })));
const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })));
const CatalogPage = lazy(() => import('./pages/CatalogPage').then(m => ({ default: m.CatalogPage })));
const ComponentsPage = lazy(() => import('./pages/ComponentsPage').then(m => ({ default: m.ComponentsPage })));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage').then(m => ({ default: m.CategoriesPage })));
const ProductDetailsPage = lazy(() => import('./pages/ProductDetailsPage').then(m => ({ default: m.ProductDetailsPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then(m => ({ default: m.OrdersPage })));
const ConfigurationsPage = lazy(() => import('./pages/ConfigurationsPage').then(m => ({ default: m.ConfigurationsPage })));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage').then(m => ({ default: m.FavoritesPage })));
const CartPage = lazy(() => import('./pages/CartPage').then(m => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then(m => ({ default: m.CheckoutPage })));
const CustomizerPage = lazy(() => import('./pages/CustomizerPage').then(m => ({ default: m.CustomizerPage })));
const AiGeneratorPage = lazy(() => import('./pages/AiGeneratorPage').then(m => ({ default: m.AiGeneratorPage })));
const ArenaPage = lazy(() => import('./pages/ArenaPage').then(m => ({ default: m.ArenaPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));

function Private({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'ADMIN') return <Navigate to="/profile" replace />;
  return <>{children}</>;
}

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/catalog" element={<CatalogPage />} />
              <Route path="/components" element={<ComponentsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/drones/:slug" element={<ProductDetailsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/profile" element={<Private><ProfilePage /></Private>} />
              <Route path="/orders" element={<Private><OrdersPage /></Private>} />
              <Route path="/configurations" element={<Private><ConfigurationsPage /></Private>} />
              <Route path="/favorites" element={<Private><FavoritesPage /></Private>} />
              <Route path="/cart" element={<Private><CartPage /></Private>} />
              <Route path="/checkout" element={<Private><CheckoutPage /></Private>} />
              <Route path="/customizer" element={<Private><CustomizerPage /></Private>} />
              <Route path="/ai-generator" element={<Private><AiGeneratorPage /></Private>} />
              <Route path="/arena" element={<ArenaPage />} />
              <Route path="/join" element={<Private admin><JoinPage /></Private>} />
              <Route path="/admin/*" element={<Private admin><AdminPage /></Private>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
};

export default App;
