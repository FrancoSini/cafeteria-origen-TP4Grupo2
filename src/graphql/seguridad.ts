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

const MENSAJE_ERROR_INTERNO = 'Error interno del servidor.';
const MENSAJE_VALIDACION = 'Consulta GraphQL no válida.';
const MENSAJE_VARIABLES = 'Las variables de la consulta no son válidas.';

// "Did you mean "yo"?", "Did you mean the enum value "PENDIENTE"?", etc.
const SUGERENCIA = /\s*Did you mean[\s\S]*?\?\s*$/;

function esProduccion(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * Única salida de los errores hacia el cliente (Apollo `formatError`).
 *
 * - Vulnerabilidad 31: en producción no se filtran sugerencias del esquema,
 *   ni en la validación ni en la conversión de variables.
 * - Fallas 21–22 del TP4: un error no previsto nunca muestra su mensaje
 *   original (puede traer SQL) ni el stack trace.
 *
 * @param error   El error ya formateado por Apollo.
 * @param original El error original (se registra en el log del servidor).
 */
export function formatearErrorGraphql(
  error: GraphQLFormattedError,
  original?: unknown
): GraphQLFormattedError {
  const code = error.extensions?.code;

  // 1. Errores no previstos: mensaje genérico en todos los entornos.
  if (code === 'INTERNAL_SERVER_ERROR') {
    console.error('[graphql] error interno:', original ?? error.message);

    return {
      message: MENSAJE_ERROR_INTERNO,
      ...(error.path ? { path: error.path } : {}),
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    };
  }

  // 2. Nunca se devuelve el stack trace (tampoco en desarrollo).
  const { stacktrace: _stacktrace, ...extensiones } = error.extensions ?? {};
  const limpio: GraphQLFormattedError = {
    ...error,
    extensions: extensiones,
  };

  if (!esProduccion()) {
    return limpio;
  }

  // 3. Producción: la validación responde un mensaje genérico.
  if (code === 'GRAPHQL_VALIDATION_FAILED') {
    return {
      message: MENSAJE_VALIDACION,
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    };
  }

  // 4. Producción: errores al convertir variables. graphql-js arma estos
  //    mensajes con la entrada del usuario y con sugerencias del esquema.
  if (code === 'BAD_USER_INPUT' && error.message.startsWith('Variable "$')) {
    return {
      message: MENSAJE_VARIABLES,
      ...(error.locations ? { locations: error.locations } : {}),
      extensions: { code: 'BAD_USER_INPUT' },
    };
  }

  // 5. Defensa en profundidad: cualquier otra sugerencia se recorta.
  return {
    ...limpio,
    message: error.message.replace(SUGERENCIA, ''),
  };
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