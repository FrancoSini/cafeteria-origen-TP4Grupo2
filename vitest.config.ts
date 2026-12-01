
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/graphql/**/*.test.ts'],
    environment: 'node',
    globals: false,
    clearMocks: true,

    // Garantizar el entorno de pruebas incluso al cargar .env.
    env: {
      NODE_ENV: 'test',
    },
  },
});
