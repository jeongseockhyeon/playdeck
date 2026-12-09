import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';
import App from '@renderer/App';

describe('App', () => {
  it('renders the PlayDeck title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'PlayDeck' })).toBeInTheDocument();
  });
});
