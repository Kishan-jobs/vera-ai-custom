import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';
import { LoginPage } from '../pages/LoginPage.jsx';

describe('VeraAI Frontend Login & Theme', () => {
  it('renders VeraAI sign-in form and quick development account buttons', () => {
    render(
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText(/Sign in to VeraAI/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeInTheDocument();
    expect(screen.getByText(/Admin: admin@veraai.local/i)).toBeInTheDocument();
  });
});
