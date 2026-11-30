
export const typeDefs = `#graphql
  enum Rol {
    ADMIN
    BARISTA
    MOZO
    CLIENTE
  }

  type Usuario {
    id: ID!
    usuario: String!
    rol: Rol!
  }

  type Query {
    yo: Usuario
  }
`;
