
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Fuente única del contrato GraphQL.
// Apollo y GraphQL Code Generator utilizan schema.graphql.
export const typeDefs = readFileSync(
  join(__dirname, 'schema.graphql'),
  'utf8'
);
