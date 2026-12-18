import type { ApolloServerPlugin } from '@apollo/server';
import {
  GraphQLError,
  Kind,
  type DocumentNode,
  type FragmentDefinitionNode,
  type GraphQLFormattedError,
  type GraphQLNamedType,
  type GraphQLObjectType,
  type GraphQLOutputType,
  type GraphQLSchema,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValueNode,
} from 'graphql';

/** Falla 26: alias por operación. */
export const MAX_ALIAS = 10;
/** Falla 27: profundidad máxima (el campo raíz cuenta 1). */
export const MAX_PROFUNDIDAD = 6;
/** Falla 28: costo máximo por operación. */
/** Máximo que aceptan los argumentos limit de las listas (igual que en Zod). */
export const MAX_LIMIT_LISTA = 100;

export const MAX_COSTO = 20_000;
/** Multiplicador de una lista que no indica `limit`. */
const FACTOR_LISTA_SIN_LIMIT = 10;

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

/* =============================================================================
   Límites por operación (fallas 26, 27 y 28)
   -----------------------------------------------------------------------------
   Se analiza el documento ANTES de ejecutar cualquier resolver. Los fragmentos
   (con nombre e inline) se recorren igual que los campos, para que no sirvan
   para esconder profundidad ni alias.
   ============================================================================= */

export interface AnalisisConsulta {
  alias: number;
  profundidad: number;
  costo: number;
}

type Variables = Record<string, unknown> | undefined;

function valorEntero(valor: ValueNode, variables: Variables): number | null {
  if (valor.kind === Kind.INT) return Number(valor.value);
  if (valor.kind === Kind.VARIABLE) {
    const v = variables?.[valor.name.value];
    return typeof v === 'number' && Number.isInteger(v) ? v : null;
  }
  return null;
}

/*
 * Leemos los tipos por su nombre ("[Pedido!]!") en lugar de usar isListType o
 * isObjectType. Esas funciones usan instanceof, y en Vitest el paquete graphql
 * se carga dos veces (ESM y CJS): con instanceof el plugin fallaría en los
 * tests. El nombre del tipo dice lo mismo y no depende de qué copia se cargó.
 */
function esLista(tipo: GraphQLOutputType): boolean {
  return String(tipo).replace(/!$/, '').startsWith('[');
}

function tipoObjeto(
  schema: GraphQLSchema,
  tipo: GraphQLNamedType | GraphQLOutputType | null | undefined
): GraphQLObjectType | null {
  if (!tipo) return null;
  const nombre = String(tipo).replace(/[[\]!]/g, '');
  const encontrado = schema.getType(nombre);
  return encontrado && 'getInterfaces' in encontrado && 'getFields' in encontrado
    ? (encontrado as GraphQLObjectType)
    : null;
}

export function analizarOperacion(
  schema: GraphQLSchema,
  operacion: OperationDefinitionNode,
  fragmentos: ReadonlyMap<string, FragmentDefinitionNode>,
  variables?: Variables
): AnalisisConsulta {
  const resultado: AnalisisConsulta = { alias: 0, profundidad: 0, costo: 0 };

  const raiz =
    operacion.operation === 'mutation' ? schema.getMutationType() : schema.getQueryType();

  function recorrer(
    seleccion: SelectionSetNode,
    tipo: GraphQLObjectType | null | undefined,
    profundidad: number,
    multiplicador: number,
    visitados: ReadonlySet<string>
  ): void {
    for (const nodo of seleccion.selections) {
      if (nodo.kind === Kind.FIELD) {
        if (nodo.name.value.startsWith('__')) continue;
        if (nodo.alias) resultado.alias++;

        const nivel = profundidad + 1;
        resultado.profundidad = Math.max(resultado.profundidad, nivel);
        resultado.costo += multiplicador;

        const definicion = tipo?.getFields()[nodo.name.value];
        if (!nodo.selectionSet || !definicion) continue;

        let factor = 1;
        if (esLista(definicion.type)) {
          const limit = nodo.arguments?.find((a) => a.name.value === 'limit');
          // Un limit fuera de rango lo rechaza el resolver con BAD_USER_INPUT, que es
          // un mensaje más útil; para el costo se cuenta como el máximo permitido.
          const pedido = limit ? valorEntero(limit.value, variables) : null;
          factor = pedido ? Math.min(pedido, MAX_LIMIT_LISTA) : FACTOR_LISTA_SIN_LIMIT;
        }
        recorrer(
          nodo.selectionSet,
          tipoObjeto(schema, definicion.type),
          nivel,
          Math.min(multiplicador * factor, MAX_COSTO * 10),
          visitados
        );
      } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
        const condicion = nodo.typeCondition ? schema.getType(nodo.typeCondition.name.value) : tipo;
        recorrer(nodo.selectionSet, tipoObjeto(schema, condicion) ?? tipo, profundidad, multiplicador, visitados);
      } else {
        const nombre = nodo.name.value;
        const fragmento = fragmentos.get(nombre);
        if (!fragmento || visitados.has(nombre)) continue;
        const condicion = schema.getType(fragmento.typeCondition.name.value);
        recorrer(
          fragmento.selectionSet,
          tipoObjeto(schema, condicion) ?? tipo,
          profundidad,
          multiplicador,
          new Set([...visitados, nombre])
        );
      }
    }
  }

  recorrer(operacion.selectionSet, raiz, 0, 1, new Set());
  return resultado;
}

function errorLimite(mensaje: string, code: 'BAD_USER_INPUT' | 'TOO_MANY_REQUESTS'): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code, http: { status: 400 } } });
}

export function verificarLimites(analisis: AnalisisConsulta): void {
  if (analisis.alias > MAX_ALIAS) {
    throw errorLimite(`La consulta usa demasiados alias (máximo ${MAX_ALIAS}).`, 'BAD_USER_INPUT');
  }
  if (analisis.profundidad > MAX_PROFUNDIDAD) {
    throw errorLimite(
      `La consulta excede la profundidad máxima permitida (${MAX_PROFUNDIDAD}).`,
      'BAD_USER_INPUT'
    );
  }
  if (analisis.costo > MAX_COSTO) {
    throw errorLimite('La consulta es demasiado costosa. Pedí menos datos o usá un limit menor.', 'TOO_MANY_REQUESTS');
  }
}

/** Plugin de Apollo: corta la operación antes de ejecutar los resolvers. */
export const pluginLimitesConsulta: ApolloServerPlugin = {
  async requestDidStart() {
    return {
      async didResolveOperation({ document, operation, schema, request }) {
        if (!operation) return;
        const fragmentos = new Map<string, FragmentDefinitionNode>();
        for (const def of (document as DocumentNode).definitions) {
          if (def.kind === Kind.FRAGMENT_DEFINITION) fragmentos.set(def.name.value, def);
        }
        verificarLimites(analizarOperacion(schema, operation, fragmentos, request.variables));
      },
    };
  },
};
