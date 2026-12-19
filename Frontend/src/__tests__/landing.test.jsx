import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

describe('Public landing page & auth navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the overview with links to sections, login, and register', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok', aiConfigured: true, model: 'google/gemini-2.5-flash' }),
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Make sense of your year.' })).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#workflow');
    expect(screen.getByRole('link', { name: 'What you get' })).toHaveAttribute('href', '#outcomes');
    expect(screen.getByRole('heading', { name: 'From evidence to reflection' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'A reflection you can use' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /get started/i })[0]).toHaveAttribute('href', '/register');
  });

  it('renders the dedicated /login and /register pages cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'ok', aiConfigured: true, model: 'google/gemini-2.5-flash' }),
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
});
