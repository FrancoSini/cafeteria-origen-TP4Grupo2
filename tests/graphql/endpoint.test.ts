
import { describe, it, expect } from 'vitest';
import request from 'supertest';

import app from '../../src/app';

describe('CA-1.1 - Endpoint GraphQL', () => {
  it('debe ejecutar una consulta GraphQL mediante POST /graphql', async () => {
    const respuesta = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({
        query: 'query ConsultarTipo { __typename }',
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      data: {
        __typename: 'Query',
      },
    });
  });

  it('debe rechazar consultas GraphQL mediante GET', async () => {
    const respuesta = await request(app)
      .get('/graphql')
      .query({
        query: 'query ConsultarTipo { __typename }',
      })
      .set('Accept', 'application/json');

    expect(respuesta.status).toBe(405);
  });

  it('debe rechazar mutaciones GraphQL mediante GET', async () => {
    const respuesta = await request(app)
      .get('/graphql')
      .query({
        query: 'mutation CerrarSesion { logout }',
      })
      .set('Accept', 'application/json');

    expect(respuesta.status).toBe(405);
  });
});
