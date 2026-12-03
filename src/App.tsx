import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import InvestigationPage from './pages/InvestigationPage';
import TransactionPage from './pages/TransactionPage';
import WalletPage from './pages/WalletPage';
import WatchlistPage from './pages/WatchlistPage';
import HistoryPage from './pages/HistoryPage';
import ComparePage from './pages/ComparePage';
import AboutPage from './pages/AboutPage';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="investigations/:id" element={<InvestigationPage />} />
        <Route path="transactions/:hash" element={<TransactionPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="wallet/:address" element={<WalletPage />} />
        <Route path="watchlist" element={<WatchlistPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="compare" element={<ComparePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
