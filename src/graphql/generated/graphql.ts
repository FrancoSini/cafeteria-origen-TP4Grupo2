import { GraphQLResolveInfo } from 'graphql';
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

export type CambiarRolInput = {
  nuevoRol: Rol;
  usuarioId: Scalars['ID']['input'];
};

export type CrearResenaInput = {
  calificacion: Scalars['Int']['input'];
  comentario?: InputMaybe<Scalars['String']['input']>;
  productoId: Scalars['ID']['input'];
};

export type EstadoConexion = {
  __typename?: 'EstadoConexion';
  latenciaMs?: Maybe<Scalars['Int']['output']>;
  mensaje: Scalars['String']['output'];
  ok: Scalars['Boolean']['output'];
  servicio: Scalars['String']['output'];
  verificadoEn: Scalars['String']['output'];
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
  precioUnitario: Scalars['Float']['output'];
  productoId: Scalars['ID']['output'];
  productoNombre: Scalars['String']['output'];
  subtotal: Scalars['Float']['output'];
};

export type ItemPedidoInput = {
  cantidad: Scalars['Int']['input'];
  productoId: Scalars['ID']['input'];
};

export type Mutation = {
  __typename?: 'Mutation';
  cambiarEstadoPedido: Pedido;
  cambiarRol: Usuario;
  crearPedido: Pedido;
  crearResena: Resena;
  login: Usuario;
  logout: Scalars['Boolean']['output'];
};


export type MutationCambiarEstadoPedidoArgs = {
  estado: EstadoPedido;
  id: Scalars['ID']['input'];
};


export type MutationCambiarRolArgs = {
  input: CambiarRolInput;
};


export type MutationCrearPedidoArgs = {
  input: NuevoPedidoInput;
};


export type MutationCrearResenaArgs = {
  input: CrearResenaInput;
};


export type MutationLoginArgs = {
  contrasena: Scalars['String']['input'];
  usuario: Scalars['String']['input'];
};

export type NuevoPedidoInput = {
  cliente?: InputMaybe<Scalars['String']['input']>;
  items: Array<ItemPedidoInput>;
  mesa?: InputMaybe<Scalars['String']['input']>;
};

export type Pedido = {
  __typename?: 'Pedido';
  cliente?: Maybe<Scalars['String']['output']>;
  creadoEn: Scalars['String']['output'];
  estado: EstadoPedido;
  id: Scalars['ID']['output'];
  items: Array<ItemPedido>;
  mesa?: Maybe<Scalars['String']['output']>;
  total: Scalars['Float']['output'];
};

export type Producto = {
  __typename?: 'Producto';
  descripcion: Scalars['String']['output'];
  gramos?: Maybe<Scalars['Float']['output']>;
  id: Scalars['ID']['output'];
  nombre: Scalars['String']['output'];
  precio: Scalars['Float']['output'];
  tamano?: Maybe<Scalars['String']['output']>;
  tipo: TipoProducto;
  variedad?: Maybe<Scalars['String']['output']>;
};

export type Query = {
  __typename?: 'Query';
  pedido?: Maybe<Pedido>;
  pedidos: Array<Pedido>;
  probarConexion: EstadoConexion;
  producto?: Maybe<Producto>;
  productos: Array<Producto>;
  reportePorOrigen: Array<ReporteOrigen>;
  resenas: Array<Resena>;
  usuarios: Array<Usuario>;
  yo?: Maybe<Usuario>;
};


export type QueryPedidoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryPedidosArgs = {
  estado?: InputMaybe<EstadoPedido>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  mesa?: InputMaybe<Scalars['String']['input']>;
};


export type QueryProductoArgs = {
  id: Scalars['ID']['input'];
};


export type QueryProductosArgs = {
  filtro?: InputMaybe<FiltroProductoInput>;
};


export type QueryReportePorOrigenArgs = {
  origen?: InputMaybe<Scalars['String']['input']>;
};


export type QueryResenasArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  origen?: InputMaybe<Scalars['String']['input']>;
  productoId?: InputMaybe<Scalars['ID']['input']>;
};


export type QueryUsuariosArgs = {
  rol?: InputMaybe<Rol>;
};

export type ReporteOrigen = {
  __typename?: 'ReporteOrigen';
  origen: Scalars['String']['output'];
  promedioCalificacion: Scalars['Float']['output'];
  totalProductos: Scalars['Int']['output'];
  totalResenas: Scalars['Int']['output'];
};

export type Resena = {
  __typename?: 'Resena';
  autorId?: Maybe<Scalars['ID']['output']>;
  autorUsuario?: Maybe<Scalars['String']['output']>;
  calificacion: Scalars['Int']['output'];
  comentario?: Maybe<Scalars['String']['output']>;
  creadaEn: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  productoId: Scalars['ID']['output'];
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
  CambiarRolInput: CambiarRolInput;
  CrearResenaInput: CrearResenaInput;
  EstadoConexion: ResolverTypeWrapper<EstadoConexion>;
  EstadoPedido: EstadoPedido;
  FiltroProductoInput: FiltroProductoInput;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  ItemPedido: ResolverTypeWrapper<ItemPedido>;
  ItemPedidoInput: ItemPedidoInput;
  Mutation: ResolverTypeWrapper<Record<PropertyKey, never>>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: ResolverTypeWrapper<Pedido>;
  Producto: ResolverTypeWrapper<Producto>;
  Query: ResolverTypeWrapper<Record<PropertyKey, never>>;
  ReporteOrigen: ResolverTypeWrapper<ReporteOrigen>;
  Resena: ResolverTypeWrapper<Resena>;
  Rol: Rol;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  TipoProducto: TipoProducto;
  Usuario: ResolverTypeWrapper<Usuario>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  Boolean: Scalars['Boolean']['output'];
  CambiarRolInput: CambiarRolInput;
  CrearResenaInput: CrearResenaInput;
  EstadoConexion: EstadoConexion;
  FiltroProductoInput: FiltroProductoInput;
  Float: Scalars['Float']['output'];
  ID: Scalars['ID']['output'];
  Int: Scalars['Int']['output'];
  ItemPedido: ItemPedido;
  ItemPedidoInput: ItemPedidoInput;
  Mutation: Record<PropertyKey, never>;
  NuevoPedidoInput: NuevoPedidoInput;
  Pedido: Pedido;
  Producto: Producto;
  Query: Record<PropertyKey, never>;
  ReporteOrigen: ReporteOrigen;
  Resena: Resena;
  String: Scalars['String']['output'];
  Usuario: Usuario;
}>;

export type EstadoConexionResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['EstadoConexion'] = ResolversParentTypes['EstadoConexion']> = ResolversObject<{
  latenciaMs?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  mensaje?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  ok?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  servicio?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  verificadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type ItemPedidoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['ItemPedido'] = ResolversParentTypes['ItemPedido']> = ResolversObject<{
  cantidad?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  precioUnitario?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  productoId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  productoNombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  subtotal?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type MutationResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Mutation'] = ResolversParentTypes['Mutation']> = ResolversObject<{
  cambiarEstadoPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCambiarEstadoPedidoArgs, 'estado' | 'id'>>;
  cambiarRol?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationCambiarRolArgs, 'input'>>;
  crearPedido?: Resolver<ResolversTypes['Pedido'], ParentType, ContextType, RequireFields<MutationCrearPedidoArgs, 'input'>>;
  crearResena?: Resolver<ResolversTypes['Resena'], ParentType, ContextType, RequireFields<MutationCrearResenaArgs, 'input'>>;
  login?: Resolver<ResolversTypes['Usuario'], ParentType, ContextType, RequireFields<MutationLoginArgs, 'contrasena' | 'usuario'>>;
  logout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
}>;

export type PedidoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Pedido'] = ResolversParentTypes['Pedido']> = ResolversObject<{
  cliente?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadoEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  estado?: Resolver<ResolversTypes['EstadoPedido'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['ItemPedido']>, ParentType, ContextType>;
  mesa?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  total?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
}>;

export type ProductoResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Producto'] = ResolversParentTypes['Producto']> = ResolversObject<{
  descripcion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  gramos?: Resolver<Maybe<ResolversTypes['Float']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  nombre?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  precio?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  tamano?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  tipo?: Resolver<ResolversTypes['TipoProducto'], ParentType, ContextType>;
  variedad?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  pedido?: Resolver<Maybe<ResolversTypes['Pedido']>, ParentType, ContextType, RequireFields<QueryPedidoArgs, 'id'>>;
  pedidos?: Resolver<Array<ResolversTypes['Pedido']>, ParentType, ContextType, Partial<QueryPedidosArgs>>;
  probarConexion?: Resolver<ResolversTypes['EstadoConexion'], ParentType, ContextType>;
  producto?: Resolver<Maybe<ResolversTypes['Producto']>, ParentType, ContextType, RequireFields<QueryProductoArgs, 'id'>>;
  productos?: Resolver<Array<ResolversTypes['Producto']>, ParentType, ContextType, Partial<QueryProductosArgs>>;
  reportePorOrigen?: Resolver<Array<ResolversTypes['ReporteOrigen']>, ParentType, ContextType, Partial<QueryReportePorOrigenArgs>>;
  resenas?: Resolver<Array<ResolversTypes['Resena']>, ParentType, ContextType, Partial<QueryResenasArgs>>;
  usuarios?: Resolver<Array<ResolversTypes['Usuario']>, ParentType, ContextType, Partial<QueryUsuariosArgs>>;
  yo?: Resolver<Maybe<ResolversTypes['Usuario']>, ParentType, ContextType>;
}>;

export type ReporteOrigenResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['ReporteOrigen'] = ResolversParentTypes['ReporteOrigen']> = ResolversObject<{
  origen?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  promedioCalificacion?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  totalProductos?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  totalResenas?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
}>;

export type ResenaResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Resena'] = ResolversParentTypes['Resena']> = ResolversObject<{
  autorId?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  autorUsuario?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  calificacion?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  comentario?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  creadaEn?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  productoId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
}>;

export type UsuarioResolvers<ContextType = ContextoGraphql, ParentType extends ResolversParentTypes['Usuario'] = ResolversParentTypes['Usuario']> = ResolversObject<{
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  rol?: Resolver<ResolversTypes['Rol'], ParentType, ContextType>;
  usuario?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
}>;

export type Resolvers<ContextType = ContextoGraphql> = ResolversObject<{
  EstadoConexion?: EstadoConexionResolvers<ContextType>;
  ItemPedido?: ItemPedidoResolvers<ContextType>;
  Mutation?: MutationResolvers<ContextType>;
  Pedido?: PedidoResolvers<ContextType>;
  Producto?: ProductoResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  ReporteOrigen?: ReporteOrigenResolvers<ContextType>;
  Resena?: ResenaResolvers<ContextType>;
  Usuario?: UsuarioResolvers<ContextType>;
}>;

