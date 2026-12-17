import {
  GraphQLError,
  Kind,
  parse,
  type DocumentNode,
  type GraphQLFormattedError,
  type SelectionSetNode,
  type ValueNode,
} from 'graphql';

const MAX_PROFUNDIDAD_DEFAULT = 6;
const MAX_COSTO_DEFAULT = 100;

export function introspeccionHabilitada(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export function formatearErrorGraphql(
  error: GraphQLFormattedError
): GraphQLFormattedError {
  if (
    process.env.NODE_ENV === 'production' &&
    error.extensions?.code === 'GRAPHQL_VALIDATION_FAILED'
  ) {
    return {
      message: 'Consulta GraphQL no válida.',
      extensions: {
        code: 'GRAPHQL_VALIDATION_FAILED',
      },
    };
  }

  return error;
}

function extraerEnteroLiteral(valor?: ValueNode): number | null {
  if (!valor) return null;
  if (valor.kind === Kind.INT) {
    const n = Number(valor.value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function calcularProfundidadSelectionSet(
  selectionSet: SelectionSetNode | undefined,
  profundidadActual: number
): number {
  if (!selectionSet) return profundidadActual;

  let maxAlcanzada = profundidadActual;

  for (const seleccion of selectionSet.selections) {
    if (seleccion.kind === Kind.FIELD) {
      if (seleccion.name.value.startsWith('__')) continue;
      const sigProfundidad = profundidadActual + 1;
      if (sigProfundidad > maxAlcanzada) {
        maxAlcanzada = sigProfundidad;
      }
      const profundaHija = calcularProfundidadSelectionSet(
        seleccion.selectionSet,
        sigProfundidad
      );
      if (profundaHija > maxAlcanzada) {
        maxAlcanzada = profundaHija;
      }
    } else if (
      seleccion.kind === Kind.INLINE_FRAGMENT ||
      seleccion.kind === Kind.FRAGMENT_SPREAD
    ) {
      if (seleccion.kind === Kind.INLINE_FRAGMENT) {
        const profundaFrag = calcularProfundidadSelectionSet(
          seleccion.selectionSet,
          profundidadActual
        );
        if (profundaFrag > maxAlcanzada) {
          maxAlcanzada = profundaFrag;
        }
      }
    }
  }

  return maxAlcanzada;
}

export function validarProfundidadConsulta(
  documento: DocumentNode,
  maxProfundidad = MAX_PROFUNDIDAD_DEFAULT
): void {
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.OPERATION_DEFINITION) {
      const profundidad = calcularProfundidadSelectionSet(
        definicion.selectionSet,
        0
      );
      if (profundidad > maxProfundidad) {
        throw new GraphQLError(
          `La consulta excede la profundidad máxima permitida (${maxProfundidad}).`,
          {
            extensions: {
              code: 'BAD_USER_INPUT',
            },
          }
        );
      }
    }
  }
}

function calcularCostoSelectionSet(
  selectionSet: SelectionSetNode | undefined,
  multiplicador: number
): number {
  if (!selectionSet) return 0;

  let costo = 0;

  for (const seleccion of selectionSet.selections) {
    if (seleccion.kind === Kind.FIELD) {
      if (seleccion.name.value.startsWith('__')) {
        costo += 1;
        continue;
      }

      let multiplicadorCampo = multiplicador;
      for (const arg of seleccion.arguments ?? []) {
        if (
          arg.name.value === 'limit' ||
          arg.name.value === 'first' ||
          arg.name.value === 'offset'
        ) {
          const val = extraerEnteroLiteral(arg.value);
          if (val !== null && val > 0) {
            multiplicadorCampo = Math.min(multiplicadorCampo * val, 10000);
          }
        }
      }

      const costoCampo = 1 * multiplicadorCampo;
      costo += costoCampo;
      costo += calcularCostoSelectionSet(
        seleccion.selectionSet,
        multiplicadorCampo
      );
    } else if (seleccion.kind === Kind.INLINE_FRAGMENT) {
      costo += calcularCostoSelectionSet(
        seleccion.selectionSet,
        multiplicador
      );
    }
  }

  return costo;
}

export function validarCostoConsulta(
  documento: DocumentNode,
  maxCosto = MAX_COSTO_DEFAULT
): void {
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.OPERATION_DEFINITION) {
      const costo = calcularCostoSelectionSet(definicion.selectionSet, 1);
      if (costo > maxCosto) {
        throw new GraphQLError(
          `La consulta excede el costo máximo permitido (${maxCosto}).`,
          {
            extensions: {
              code: 'BAD_USER_INPUT',
            },
          }
        );
      }
    }
  }
}

export function validarSeguridadConsultaGraphql(consulta: string): void {
  const documento = parse(consulta);
  validarProfundidadConsulta(documento, MAX_PROFUNDIDAD_DEFAULT);
  validarCostoConsulta(documento, MAX_COSTO_DEFAULT);
}