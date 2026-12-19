import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { construirTypeDefs } from './entorno-test';

// Fuente única del contrato GraphQL: schema.graphql (también lo lee Codegen).
export const typeDefsBase = readFileSync(join(__dirname, 'schema.graphql'), 'utf8');

// Con NODE_ENV=test se suman resetear y sembrar (ver entorno-test.ts).
export const typeDefs = construirTypeDefs(process.env.NODE_ENV);
