import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/graphql/**/*.test.ts', 'tests/seguridad/**/*.test.ts'],
    environment: 'node',
    globals: false,
    clearMocks: true,

    // PGlite tarda en arrancar cuando corren muchos archivos en paralelo.
    hookTimeout: 30000,
    testTimeout: 15000,

    // Garantizar el entorno de pruebas incluso al cargar .env.
    env: {
      NODE_ENV: 'test',
    },
  },
});