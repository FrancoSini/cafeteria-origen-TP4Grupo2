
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
      },
    },
  },
};

export default config;
