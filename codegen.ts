
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'src/graphql/schema.graphql',
  generates: {
    'src/graphql/generated/graphql.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        contextType: '../contexto#ContextoGraphql',
        useIndexSignature: true,
        enumsAsTypes: true,
        // Los resolvers de campo reciben la fila de la base como "parent".
        mappers: {
          Pedido: '../../tipos#Pedido as PedidoFila',
          ItemPedido: '../../tipos#PedidoItem as PedidoItemFila',
          Mesa: '../../tipos#Mesa as MesaFila',
        },
      },
    },
  },
};

export default config;
