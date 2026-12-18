import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Kind, parse, type ObjectTypeDefinitionNode, type ObjectTypeExtensionNode } from 'graphql';
import { describe, expect, it } from 'vitest';

const GRAPHQL = join(__dirname, '../../src/graphql');
const SERVICIOS = join(__dirname, '../../src/services');

/** Nombres de los campos de Query o Mutation en schema.graphql (incluye `extend type`). */
function camposDe(tipo: 'Query' | 'Mutation'): string[] {
  const documento = parse(readFileSync(join(GRAPHQL, 'schema.graphql'), 'utf8'));
  return documento.definitions
    .filter(
      (d): d is ObjectTypeDefinitionNode | ObjectTypeExtensionNode =>
        (d.kind === Kind.OBJECT_TYPE_DEFINITION || d.kind === Kind.OBJECT_TYPE_EXTENSION) && d.name.value === tipo
    )
    .flatMap((d) => (d.fields ?? []).map((f) => f.name.value));
}

describe('Estructura de la consigna (CA-90)', () => {
  it('CA-90.1: src/graphql/resolvers/ tiene un archivo por tipo y ya no están los archivos viejos', () => {
    const archivos = readdirSync(join(GRAPHQL, 'resolvers')).sort();
    expect(archivos).toEqual(['index.ts', 'mesa.ts', 'pedido.ts', 'producto.ts', 'reporte.ts', 'resena.ts', 'usuario.ts']);
    for (const viejo of ['resolvers.ts', 'pedidos.resolver.ts', 'productos.resolver.ts']) {
      expect(existsSync(join(GRAPHQL, viejo)), viejo).toBe(false);
    }
  });

  it('CA-90.2: resolvers/index.ts tiene un resolver para cada Query y cada Mutation del esquema', async () => {
    const { resolvers } = await import('../../src/graphql/resolvers/index');
    for (const tipo of ['Query', 'Mutation'] as const) {
      const definidos = Object.keys(resolvers[tipo]).sort();
      expect(definidos, tipo).toEqual(camposDe(tipo).sort());
    }
  });

  it('CA-90.3: loaders.ts reemplaza a dataloaders.ts', async () => {
    expect(existsSync(join(GRAPHQL, 'dataloaders.ts'))).toBe(false);
    const loaders = await import('../../src/graphql/loaders');
    expect(typeof loaders.crearDataLoaders).toBe('function');
    expect(typeof loaders.buscarProductosPorIds).toBe('function');
  });
});

describe('Los servicios no conocen GraphQL (CA-93)', () => {
  it('CA-93.1: ningún archivo de src/services importa de src/graphql ni de graphql', () => {
    const conGraphql = readdirSync(SERVICIOS).filter((archivo) =>
      /from\s+['"](\.\.\/graphql\/|graphql['"])/.test(readFileSync(join(SERVICIOS, archivo), 'utf8'))
    );
    expect(conGraphql).toEqual([]);
  });
});
