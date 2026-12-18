/**
 * Errores del dominio. Los servicios no conocen GraphQL (CA-93): lanzan
 * ErrorDominio y el resolver lo traduce a su extensions.code
 * (traducirErrorDominio en src/graphql/errores.ts).
 */
export type CodigoDominio = 'ENTRADA_INVALIDA' | 'NO_ENCONTRADO' | 'PROHIBIDO';

export class ErrorDominio extends Error {
  constructor(
    readonly codigo: CodigoDominio,
    mensaje: string
  ) {
    super(mensaje);
    this.name = 'ErrorDominio';
  }
}
