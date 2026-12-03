import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ClubDataProvider } from './context/ClubDataContext';
import { ToastContainer } from './components/common/ToastContainer';
import { AppRouter } from './routes/AppRouter';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ClubDataProvider>
          <BrowserRouter>
            <AppRouter />
            <ToastContainer />
          </BrowserRouter>
        </ClubDataProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
