import { GraphQLResolveInfo } from 'graphql';
import { Pedido as PedidoFila, PedidoItem as PedidoItemFila, Mesa as MesaFila } from '../../tipos';
import { ContextoGraphql } from '../contexto';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type EstadoPedido =
  | 'CANCELADO'
  | 'ENTREGADO'
  | 'EN_PREPARACION'
  | 'LISTO'
  | 'PENDIENTE';

export type FiltroProductoInput = {
  origen?: InputMaybe<Scalars['String']['input']>;
  precioMaximo?: InputMaybe<Scalars['Float']['input']>;
  texto?: InputMaybe<Scalars['String']['input']>;
  tipo?: InputMaybe<TipoProducto>;
};

export type ItemPedido = {
  __typename?: 'ItemPedido';
  cantidad: Scalars['Int']['output'];
  producto: Producto;
  subtotal: Scalars['Int']['output'];
};

export type ItemPedidoInput = {
  cantidad: Scalars['Int']['input'];
  productoId: Scalars['ID']['input'];
};

export type Mesa = {
  __typename?: 'Mesa';
  id: Scalars['ID']['output'];
  numero: Scalars['Int']['output'];
  /** Solo personal (BARISTA, MOZO, ADMIN): falla 30. */
  pedidos: Array<Pedido>;
};


export type MesaPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
};

export type Mutation = {
  __typename?: 'Mutation';
  /** Usuario logueado. Pide la contraseña actual; la nueva, de 8 caracteres o más. */
  cambiarContrasena: Scalars['Boolean']['output'];
  /** BARISTA, ADMIN. */
  cambiarEstadoPedido: Pedido;
  /** ADMIN. Nadie puede cambiarse su propio rol (falla 19). */
  cambiarRol: Usuario;
  crearPedido: Pedido;
  /** ADMIN. */
  crearProducto: Producto;
  /** Usuario logueado. */
  crearResena: Resena;
  /** ADMIN. */
  editarProducto: Producto;
  /** ADMIN. Lo da de baja: deja de aparecer en el menú. */
  eliminarProducto: Scalars['Boolean']['output'];
  login: Usuario;
  logout: Scalars['Boolean']['output'];
  /** ADMIN. El host se valida contra una lista blanca (falla 20). */
  probarConexion: Scalars['Boolean']['output'];
};


export type MutationCambiarContrasenaArgs = {
  actual: Scalars['String']['input'];
  nueva: Scalars['String']['input'];
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: EstadoPedido;
  id: Scalars['ID']['input'];
};


export type MutationCambiarRolArgs = {
  rol: Rol;
  usuarioId: Scalars['ID']['input'];
};


export type MutationCrearPedidoArgs = {
  input: NuevoPedidoInput;
};


export type MutationCrearProductoArgs = {
  input: ProductoInput;
};


export type MutationCrearResenaArgs = {
  puntaje: Scalars['Int']['input'];
  texto: Scalars['String']['input'];
};


export type MutationEditarProductoArgs = {
  id: Scalars['ID']['input'];
  input: ProductoInput;
};


export type MutationEliminarProductoArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  contrasena: Scalars['String']['input'];
  usuario: Scalars['String']['input'];
};


export type MutationProbarConexionArgs = {
  host: Scalars['String']['input'];
};

export type NuevoPedidoInput = {
  cliente?: InputMaybe<Scalars['String']['input']>;
  items: Array<ItemPedidoInput>;
  /** Id de la mesa. Sin mesa = para retirar en la barra. */
  mesaId?: InputMaybe<Scalars['Int']['input']>;
};

export type Pedido = {
  __typename?: 'Pedido';
  cliente?: Maybe<Scalars['String']['output']>;
  /** ISO 8601. */
  creadoEn: Scalars['String']['output'];
  estado: EstadoPedido;
  id: Scalars['ID']['output'];
  items: Array<ItemPedido>;
  /** null = para retirar en la barra. */
  mesa?: Maybe<Mesa>;
  total: Scalars['Int']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  descripcion: Scalars['String']['output'];
  gramos?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  /** Origen con su descripción. null para pastelería. */
  origen?: Maybe<Variedad>;
  /** Resultado de calcularPrecio(), en pesos. */
  precio: Scalars['Int']['output'];
  /** Precio fijo del producto, en pesos (lo usa el formulario del panel). */
  precioBase: Scalars['Int']['output'];
  /** Pesos por gramo de café. */
  precioPorGramo: Scalars['Int']['output'];
  tamano?: Maybe<Scalars['String']['output']>;
  tipo: TipoProducto;
  /** Nombre del origen (lo usan el formulario del panel y el filtro). */
  variedad?: Maybe<Scalars['String']['output']>;
};

/** Datos del formulario de productos del panel. */
export type ProductoInput = {
  descripcion?: InputMaybe<Scalars['String']['input']>;
  gramos?: InputMaybe<Scalars['Int']['input']>;
  nombre: Scalars['String']['input'];
  precioBase: Scalars['Int']['input'];
  precioPorGramo: Scalars['Int']['input'];
  tamano?: InputMaybe<Scalars['String']['input']>;
  tipo: TipoProducto;
  /** Brasil, Colombia o Etiopía. null para pastelería. */
  variedad?: InputMaybe<Scalars['String']['input']>;
};

export type Query = {
  __typename?: 'Query';
  /** Público: conocer el id alcanza para seguir el pedido. */
  pedido?: Maybe<Pedido>;
  /** BARISTA, MOZO, ADMIN. limit máximo: 100. */
  pedidos: Array<Pedido>;
  producto?: Maybe<Producto>;
  productos: Array<Producto>;
  /** ADMIN. Fechas en ISO 8601 (por ejemplo 2026-12-01). */
  reportePorOrigen: Array<ReporteOrigen>;
  /** Público. limit máximo: 100 (falla 28). */
  resenas: Array<Resena>;
  /** ADMIN. */
  usuarios: Array<Usuario>;
  yo?: Maybe<Usuario>;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  mesaId?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro?: InputMaybe<FiltroProductoInput>;
};


export type QueryReportePorOrigenArgs = {
  desde?: InputMaybe<Scalars['String']['input']>;
  hasta?: InputMaybe<Scalars['String']['input']>;
};


export type QueryResenasArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};

export type ReporteOrigen = {
  __typename?: 'ReporteOrigen';
  facturado: Scalars['Int']['output'];
  origen: Scalars['String']['output'];
  unidades: Scalars['Int']['output'];
};

export type Resena = {
  __typename?: 'Resena';
  autor: Scalars['String']['output'];
  creadaEn: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  puntaje: Scalars['Int']['output'];
  texto: Scalars['String']['output'];
};

export type Rol =
  | 'ADMIN'
  | 'BARISTA'
  | 'CLIENTE'
  | 'MOZO';

export type TipoProducto =
  | 'ESPRESSO'
  | 'FILTRADO'
  | 'PASTELERIA';

export type Usuario = {
  __typename?: 'Usuario';
  id: Scalars['ID']['output'];
  rol: Rol;
  usuario: Scalars['String']['output'];
};

/** Origen del café: nombre y notas de cata. */
export type Variedad = {
  __typename?: 'Variedad';
  descripcion: Scalars['String']['output'];
  nombre: Scalars['String']['output'];
};

export type WithIndex<TObject> = TObject & Record<string, any>;
export type ResolversObject<TObject> = WithIndex<TObject>;

export type ResolverTypeWrapper<T> = Promise<T> | T;


export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = Record<PropertyKey, never>, TParent = Record<PropertyKey, never>, TContext = Record<PropertyKey, never>, TArgs = Record<PropertyKey, never>> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;





/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = ResolversObject<{
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  EstadoPedido: EstadoPedido;
  FiltroProductoInput: FiltroProductoInput;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedido: ResolverTypeWrapper<PedidoItemFila>;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: ResolverTypeWrapper<MesaFila>;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: ResolverTypeWrapper<PedidoFila>;
  Producto: ResolverTypeWrapper<Producto>;
  ProductoInput: ProductoInput;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  ReporteOrigen: ResolverTypeWrapper<ReporteOrigen>;
  Resena: ResolverTypeWrapper<Resena>;
  Rol: Rol;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TipoProducto: TipoProducto;
  Usuario: ResolverTypeWrapper<Usuario>;
  Variedad: ResolverTypeWrapper<Variedad>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  Boolean: Scalars['Boolean']['output'];
  FiltroProductoInput: FiltroProductoInput;
  Float: Scalars['Float']['output'];
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedido: PedidoItemFila;
  ItemPedidoInput: ItemPedidoInput;
  Mesa: MesaFila;
  Mutation: Record<PropertyKey, never>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: PedidoFila;
  Producto: Producto;
  ProductoInput: ProductoInput;
  Query: Record<PropertyKey, never>;
  ReporteOrigen: ReporteOrigen;
  Resena: Resena;
  String: Scalars['String']['output'];
  Usuario: Usuario;
  Variedad: Variedad;
}>;

export type ItemPedidoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['ItemPedido'] = ResolversParentTypes['ItemPedido']> = ResolversObject<{
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  producto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type MesaResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Mesa'] = ResolversParentTypes['Mesa']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  numero?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<MesaPedidosArgs>>;
}>;

export type MutationResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = ResolversObject<{
  cambiarContrasena?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationCambiarContrasenaArgs, 'actual' | 'nueva'>>;
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  cambiarRol?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarRolArgs, 'rol' | 'usuarioId'>>;
  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
  crearProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationCrearProductoArgs, 'input'>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationCrearResenaArgs, 'puntaje' | 'texto'>>;
  editarProducto?: Resolver<ResolversTypes['Producto'], ParentType, ContextType, RequireFields<MutationEditarProductoArgs, 'id' | 'input'>>;
  eliminarProducto?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationEliminarProductoArgs, 'id'>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'contrasena' | 'usuario'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  probarConexion?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType, RequireFields<MutationProbarConexionArgs, 'host'>>;
}>;

export type PedidoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = ResolversObject<{
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['EstadoPedido'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemPedido']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['Mesa']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ProductoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = ResolversObject<{
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  gramos?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  origen?: Resolver<Maybe<ResolversTypes['Variedad']>, ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  precioBase?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  precioPorGramo?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  tamano?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  pedido?: Resolver<Maybe<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<QueryPedidosArgs>>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, Partial<QueryProductosArgs>>;
  reportePorOrigen?: Resolver<Array<ResolversTypes['ReporteOrigen']>, ParentType, ContextType, Partial<QueryReportePorOrigenArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType, Partial<QueryResenasArgs>>;
  usuarios?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType>;
  yo?: Resolver<Maybe<ResolversTypes['Usuario']>, ParentType, ContextType>;
}>;

export type ReporteOrigenResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['ReporteOrigen'] = ResolversParentTypes['ReporteOrigen']> = ResolversObject<{
  facturado?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  origen?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  unidades?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ResenaResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = ResolversObject<{
  autor?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  creadaEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  puntaje?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  texto?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type UsuarioResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['Rol'], ParentType, ContextType>;
  usuario?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type VariedadResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Variedad'] = ResolversParentTypes['Variedad']> = ResolversObject<{
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type Resolvers<ContextType = ContextoGraphql> = ResolversObject<{
  ItemPedido?: ItemPedidoResolvers<ContextType>;
  Mesa?: MesaResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReporteOrigen?: ReporteOrigenResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
  Variedad?: VariedadResolvers<ContextType>;
}>;

