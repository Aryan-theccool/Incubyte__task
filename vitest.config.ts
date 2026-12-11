import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts'],
      exclude: ['server/index.ts', 'server/seed.ts'],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: { statements: 90, branches: 85, functions: 95, lines: 95 },
    },
  },
});
