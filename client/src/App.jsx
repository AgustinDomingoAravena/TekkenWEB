import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import CharactersPage from './pages/CharactersPage';
import CharacterMovesPage from './pages/CharacterMovesPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-vh-100 d-flex flex-column bg-light">
        <Navbar />
        <main className="flex-grow-1">
          <Routes>
            <Route path="/" element={<CharactersPage />} />
            <Route path="/character/:name/moves" element={<CharacterMovesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer className="bg-dark text-secondary text-center py-3 mt-5 small">
          <div className="container">
            TekkenWEB &mdash; Consumiendo datos de <code>tekken-api</code> (React + Node.js + Bootstrap)
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}
