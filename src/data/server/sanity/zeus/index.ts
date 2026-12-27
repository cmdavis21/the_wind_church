/* eslint-disable */

import { AllTypesProps, ReturnTypes, Ops } from './const';
export const HOST = "https://pyayajuh.api.sanity.io/v2025-03-04/graphql/production/default"


export const HEADERS = {}
export const apiSubscription = (options: chainOptions) => (query: string) => {
  try {
    const queryString = options[0] + '?query=' + encodeURIComponent(query);
    const wsString = queryString.replace('http', 'ws');
    const host = (options.length > 1 && options[1]?.websocket?.[0]) || wsString;
    const webSocketOptions = options[1]?.websocket || [host];
    const ws = new WebSocket(...webSocketOptions);
    return {
      ws,
      on: (e: (args: any) => void) => {
        ws.onmessage = (event: any) => {
          if (event.data) {
            const parsed = JSON.parse(event.data);
            const data = parsed.data;
            return e(data);
          }
        };
      },
      off: (e: (args: any) => void) => {
        ws.onclose = e;
      },
      error: (e: (args: any) => void) => {
        ws.onerror = e;
      },
      open: (e: () => void) => {
        ws.onopen = e;
      },
    };
  } catch {
    throw new Error('No websockets implemented');
  }
};
export const apiSubscriptionSSE = (options: chainOptions) => (query: string, variables?: Record<string, unknown>) => {
  const url = options[0];
  const fetchOptions = options[1] || {};

  let abortController: AbortController | null = null;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let onCallback: ((args: unknown) => void) | null = null;
  let errorCallback: ((args: unknown) => void) | null = null;
  let openCallback: (() => void) | null = null;
  let offCallback: ((args: unknown) => void) | null = null;
  let isClosing = false; // Flag to track intentional close

  const startStream = async () => {
    try {
      abortController = new AbortController();

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          ...fetchOptions.headers,
        },
        body: JSON.stringify({ query, variables }),
        signal: abortController.signal,
        ...fetchOptions,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (openCallback) {
        openCallback();
      }

      reader = response.body?.getReader() || null;
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          if (offCallback) {
            offCallback({ data: null, code: 1000, reason: 'Stream completed' });
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = line.slice(6);
              const parsed = JSON.parse(data);

              if (parsed.errors) {
                if (errorCallback) {
                  errorCallback({ data: parsed.data, errors: parsed.errors });
                }
              } else if (onCallback && parsed.data) {
                onCallback(parsed.data);
              }
            } catch {
              if (errorCallback) {
                errorCallback({ errors: ['Failed to parse SSE data'] });
              }
            }
          }
        }
      }
    } catch (err: unknown) {
      const error = err as Error;
      // Don't report errors if we're intentionally closing (AbortError) or during cleanup
      if (error.name !== 'AbortError' && !isClosing && errorCallback) {
        errorCallback({ errors: [error.message || 'Unknown error'] });
      }
    }
  };

  return {
    on: (e: (args: unknown) => void) => {
      onCallback = e;
    },
    off: (e: (args: unknown) => void) => {
      offCallback = e;
    },
    error: (e: (args: unknown) => void) => {
      errorCallback = e;
    },
    open: (e?: () => void) => {
      if (e) {
        openCallback = e;
      }
      startStream();
    },
    close: () => {
      isClosing = true; // Mark as intentionally closing to suppress error callbacks
      if (abortController) {
        abortController.abort();
      }
      if (reader) {
        // Wrap in try-catch to suppress AbortError during cleanup
        reader.cancel().catch(() => {
          // Ignore cancel errors - stream may already be closed
        });
      }
    },
  };
};
const handleFetchResponse = (response: Response): Promise<GraphQLResponse> => {
  if (!response.ok) {
    return new Promise((_, reject) => {
      response
        .text()
        .then((text) => {
          try {
            reject(JSON.parse(text));
          } catch (err) {
            reject(text);
          }
        })
        .catch(reject);
    });
  }
  return response.json() as Promise<GraphQLResponse>;
};

export const apiFetch =
  (options: fetchOptions) =>
  (query: string, variables: Record<string, unknown> = {}) => {
    const fetchOptions = options[1] || {};
    if (fetchOptions.method && fetchOptions.method === 'GET') {
      return fetch(`${options[0]}?query=${encodeURIComponent(query)}`, fetchOptions)
        .then(handleFetchResponse)
        .then((response: GraphQLResponse) => {
          if (response.errors) {
            throw new GraphQLError(response);
          }
          return response.data;
        });
    }
    return fetch(`${options[0]}`, {
      body: JSON.stringify({ query, variables }),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      ...fetchOptions,
    })
      .then(handleFetchResponse)
      .then((response: GraphQLResponse) => {
        if (response.errors) {
          throw new GraphQLError(response);
        }
        return response.data;
      });
  };

export const InternalsBuildQuery = ({
  ops,
  props,
  returns,
  options,
  scalars,
}: {
  props: AllTypesPropsType;
  returns: ReturnTypesType;
  ops: Operations;
  options?: OperationOptions;
  scalars?: ScalarDefinition;
}) => {
  const ibb = (
    k: string,
    o: InputValueType | VType,
    p = '',
    root = true,
    vars: Array<{ name: string; graphQLType: string }> = [],
  ): string => {
    const keyForPath = purifyGraphQLKey(k);
    const newPath = [p, keyForPath].join(SEPARATOR);
    if (!o) {
      return '';
    }
    if (typeof o === 'boolean' || typeof o === 'number') {
      return k;
    }
    if (typeof o === 'string') {
      return `${k} ${o}`;
    }
    if (Array.isArray(o)) {
      const args = InternalArgsBuilt({
        props,
        returns,
        ops,
        scalars,
        vars,
      })(o[0], newPath);
      return `${ibb(args ? `${k}(${args})` : k, o[1], p, false, vars)}`;
    }
    if (k === '__alias') {
      return Object.entries(o)
        .map(([alias, objectUnderAlias]) => {
          if (typeof objectUnderAlias !== 'object' || Array.isArray(objectUnderAlias)) {
            throw new Error(
              'Invalid alias it should be __alias:{ YOUR_ALIAS_NAME: { OPERATION_NAME: { ...selectors }}}',
            );
          }
          const operationName = Object.keys(objectUnderAlias)[0];
          const operation = objectUnderAlias[operationName];
          return ibb(`${alias}:${operationName}`, operation, p, false, vars);
        })
        .join('\n');
    }
    const hasOperationName = root && options?.operationName ? ' ' + options.operationName : '';
    const keyForDirectives = o.__directives ?? '';
    const query = `{${Object.entries(o)
      .filter(([k]) => k !== '__directives')
      .map((e) => ibb(...e, [p, `field<>${keyForPath}`].join(SEPARATOR), false, vars))
      .join('\n')}}`;
    if (!root) {
      return `${k} ${keyForDirectives}${hasOperationName} ${query}`;
    }
    const varsString = vars.map((v) => `${v.name}: ${v.graphQLType}`).join(', ');
    return `${k} ${keyForDirectives}${hasOperationName}${varsString ? `(${varsString})` : ''} ${query}`;
  };
  return ibb;
};

type UnionOverrideKeys<T, U> = Omit<T, keyof U> & U;

export const Thunder =
  <SCLR extends ScalarDefinition>(fn: FetchFunction, thunderGraphQLOptions?: ThunderGraphQLOptions<SCLR>) =>
  <O extends keyof typeof Ops, OVERRIDESCLR extends SCLR, R extends keyof ValueTypes = GenericOperation<O>>(
    operation: O,
    graphqlOptions?: ThunderGraphQLOptions<OVERRIDESCLR>,
  ) =>
  <Z extends ValueTypes[R]>(
    o: Z & {
      [P in keyof Z]: P extends keyof ValueTypes[R] ? Z[P] : never;
    },
    ops?: OperationOptions & { variables?: Record<string, unknown> },
  ) => {
    const options = {
      ...thunderGraphQLOptions,
      ...graphqlOptions,
    };
    return fn(
      Zeus(operation, o, {
        operationOptions: ops,
        scalars: options?.scalars,
      }),
      ops?.variables,
    ).then((data) => {
      if (options?.scalars) {
        return decodeScalarsInResponse({
          response: data,
          initialOp: operation,
          initialZeusQuery: o as VType,
          returns: ReturnTypes,
          scalars: options.scalars,
          ops: Ops,
        });
      }
      return data;
    }) as Promise<InputType<GraphQLTypes[R], Z, UnionOverrideKeys<SCLR, OVERRIDESCLR>>>;
  };

export const Chain = (...options: chainOptions) => Thunder(apiFetch(options));

export const SubscriptionThunder =
  <SCLR extends ScalarDefinition>(fn: SubscriptionFunction, thunderGraphQLOptions?: ThunderGraphQLOptions<SCLR>) =>
  <O extends keyof typeof Ops, OVERRIDESCLR extends SCLR, R extends keyof ValueTypes = GenericOperation<O>>(
    operation: O,
    graphqlOptions?: ThunderGraphQLOptions<OVERRIDESCLR>,
  ) =>
  <Z extends ValueTypes[R]>(
    o: Z & {
      [P in keyof Z]: P extends keyof ValueTypes[R] ? Z[P] : never;
    },
    ops?: OperationOptions & { variables?: Record<string, unknown> },
  ) => {
    const options = {
      ...thunderGraphQLOptions,
      ...graphqlOptions,
    };
    type CombinedSCLR = UnionOverrideKeys<SCLR, OVERRIDESCLR>;
    const returnedFunction = fn(
      Zeus(operation, o, {
        operationOptions: ops,
        scalars: options?.scalars,
      }),
    ) as SubscriptionToGraphQL<Z, GraphQLTypes[R], CombinedSCLR>;
    if (returnedFunction?.on && options?.scalars) {
      const wrapped = returnedFunction.on;
      returnedFunction.on = (fnToCall: (args: InputType<GraphQLTypes[R], Z, CombinedSCLR>) => void) =>
        wrapped((data: InputType<GraphQLTypes[R], Z, CombinedSCLR>) => {
          if (options?.scalars) {
            return fnToCall(
              decodeScalarsInResponse({
                response: data,
                initialOp: operation,
                initialZeusQuery: o as VType,
                returns: ReturnTypes,
                scalars: options.scalars,
                ops: Ops,
              }),
            );
          }
          return fnToCall(data);
        });
    }
    return returnedFunction;
  };

export const Subscription = (...options: chainOptions) => SubscriptionThunder(apiSubscription(options));
export type SubscriptionToGraphQLSSE<Z, T, SCLR extends ScalarDefinition> = {
  on: (fn: (args: InputType<T, Z, SCLR>) => void) => void;
  off: (fn: (e: { data?: InputType<T, Z, SCLR>; code?: number; reason?: string; message?: string }) => void) => void;
  error: (fn: (e: { data?: InputType<T, Z, SCLR>; errors?: string[] }) => void) => void;
  open: (fn?: () => void) => void;
  close: () => void;
};

export const SubscriptionThunderSSE =
  <SCLR extends ScalarDefinition>(fn: SubscriptionFunction, thunderGraphQLOptions?: ThunderGraphQLOptions<SCLR>) =>
  <O extends keyof typeof Ops, OVERRIDESCLR extends SCLR, R extends keyof ValueTypes = GenericOperation<O>>(
    operation: O,
    graphqlOptions?: ThunderGraphQLOptions<OVERRIDESCLR>,
  ) =>
  <Z extends ValueTypes[R]>(
    o: Z & {
      [P in keyof Z]: P extends keyof ValueTypes[R] ? Z[P] : never;
    },
    ops?: OperationOptions & { variables?: Record<string, unknown> },
  ) => {
    const options = {
      ...thunderGraphQLOptions,
      ...graphqlOptions,
    };
    type CombinedSCLR = UnionOverrideKeys<SCLR, OVERRIDESCLR>;
    const returnedFunction = fn(
      Zeus(operation, o, {
        operationOptions: ops,
        scalars: options?.scalars,
      }),
      ops?.variables,
    ) as SubscriptionToGraphQLSSE<Z, GraphQLTypes[R], CombinedSCLR>;
    if (returnedFunction?.on && options?.scalars) {
      const wrapped = returnedFunction.on;
      returnedFunction.on = (fnToCall: (args: InputType<GraphQLTypes[R], Z, CombinedSCLR>) => void) =>
        wrapped((data: InputType<GraphQLTypes[R], Z, CombinedSCLR>) => {
          if (options?.scalars) {
            return fnToCall(
              decodeScalarsInResponse({
                response: data,
                initialOp: operation,
                initialZeusQuery: o as VType,
                returns: ReturnTypes,
                scalars: options.scalars,
                ops: Ops,
              }),
            );
          }
          return fnToCall(data);
        });
    }
    return returnedFunction;
  };
export const SubscriptionSSE = (...options: chainOptions) => SubscriptionThunderSSE(apiSubscriptionSSE(options));
export const Zeus = <
  Z extends ValueTypes[R],
  O extends keyof typeof Ops,
  R extends keyof ValueTypes = GenericOperation<O>,
>(
  operation: O,
  o: Z,
  ops?: {
    operationOptions?: OperationOptions;
    scalars?: ScalarDefinition;
  },
) =>
  InternalsBuildQuery({
    props: AllTypesProps,
    returns: ReturnTypes,
    ops: Ops,
    options: ops?.operationOptions,
    scalars: ops?.scalars,
  })(operation, o as VType);

export const ZeusSelect = <T>() => ((t: unknown) => t) as SelectionFunction<T>;

export const Selector = <T extends keyof ValueTypes>(key: T) => key && ZeusSelect<ValueTypes[T]>();

export const TypeFromSelector = <T extends keyof ValueTypes>(key: T) => key && ZeusSelect<ValueTypes[T]>();
export const Gql = Chain(HOST, {
  headers: {
    'Content-Type': 'application/json',
    ...HEADERS,
  },
});

export const ZeusScalars = ZeusSelect<ScalarCoders>();

type BaseSymbol = number | string | undefined | boolean | null;

type ScalarsSelector<T, V> = {
  [X in Required<{
    [P in keyof T]: P extends keyof V
      ? V[P] extends Array<any> | undefined
        ? never
        : T[P] extends BaseSymbol | Array<BaseSymbol>
        ? P
        : never
      : never;
  }>[keyof T]]: true;
};

export const fields = <T extends keyof ModelTypes>(k: T) => {
  const t = ReturnTypes[k];
  const fnType = k in AllTypesProps ? AllTypesProps[k as keyof typeof AllTypesProps] : undefined;
  const hasFnTypes = typeof fnType === 'object' ? fnType : undefined;
  const o = Object.fromEntries(
    Object.entries(t)
      .filter(([k, value]) => {
        const isFunctionType = hasFnTypes && k in hasFnTypes && !!hasFnTypes[k as keyof typeof hasFnTypes];
        if (isFunctionType) return false;
        const isReturnType = ReturnTypes[value as string];
        if (!isReturnType) return true;
        if (typeof isReturnType !== 'string') return false;
        if (isReturnType.startsWith('scalar.')) {
          return true;
        }
        return false;
      })
      .map(([key]) => [key, true as const]),
  );
  return o as ScalarsSelector<ModelTypes[T], T extends keyof ValueTypes ? ValueTypes[T] : never>;
};

export const decodeScalarsInResponse = <O extends Operations>({
  response,
  scalars,
  returns,
  ops,
  initialZeusQuery,
  initialOp,
}: {
  ops: O;
  response: any;
  returns: ReturnTypesType;
  scalars?: Record<string, ScalarResolver | undefined>;
  initialOp: keyof O;
  initialZeusQuery: InputValueType | VType;
}) => {
  if (!scalars) {
    return response;
  }
  const builder = PrepareScalarPaths({
    ops,
    returns,
  });

  const scalarPaths = builder(initialOp as string, ops[initialOp], initialZeusQuery);
  if (scalarPaths) {
    const r = traverseResponse({ scalarPaths, resolvers: scalars })(initialOp as string, response, [ops[initialOp]]);
    return r;
  }
  return response;
};

export const traverseResponse = ({
  resolvers,
  scalarPaths,
}: {
  scalarPaths: { [x: string]: `scalar.${string}` };
  resolvers: {
    [x: string]: ScalarResolver | undefined;
  };
}) => {
  const ibb = (k: string, o: InputValueType | VType, p: string[] = []): unknown => {
    if (Array.isArray(o)) {
      return o.map((eachO) => ibb(k, eachO, p));
    }
    if (o == null) {
      return o;
    }
    const scalarPathString = p.join(SEPARATOR);
    const currentScalarString = scalarPaths[scalarPathString];
    if (currentScalarString) {
      const currentDecoder = resolvers[currentScalarString.split('.')[1]]?.decode;
      if (currentDecoder) {
        return currentDecoder(o);
      }
    }
    if (typeof o === 'boolean' || typeof o === 'number' || typeof o === 'string' || !o) {
      return o;
    }
    const entries = Object.entries(o).map(([k, v]) => [k, ibb(k, v, [...p, purifyGraphQLKey(k)])] as const);
    const objectFromEntries = entries.reduce<Record<string, unknown>>((a, [k, v]) => {
      a[k] = v;
      return a;
    }, {});
    return objectFromEntries;
  };
  return ibb;
};

export type AllTypesPropsType = {
  [x: string]:
    | undefined
    | `scalar.${string}`
    | 'enum'
    | {
        [x: string]:
          | undefined
          | string
          | {
              [x: string]: string | undefined;
            };
      };
};

export type ReturnTypesType = {
  [x: string]:
    | {
        [x: string]: string | undefined;
      }
    | `scalar.${string}`
    | undefined;
};
export type InputValueType = {
  [x: string]: undefined | boolean | string | number | [any, undefined | boolean | InputValueType] | InputValueType;
};
export type VType =
  | undefined
  | boolean
  | string
  | number
  | [any, undefined | boolean | InputValueType]
  | InputValueType;

export type PlainType = boolean | number | string | null | undefined;
export type ZeusArgsType =
  | PlainType
  | {
      [x: string]: ZeusArgsType;
    }
  | Array<ZeusArgsType>;

export type Operations = Record<string, string>;

export type VariableDefinition = {
  [x: string]: unknown;
};

export const SEPARATOR = '|';

export type fetchOptions = Parameters<typeof fetch>;
type websocketOptions = typeof WebSocket extends new (...args: infer R) => WebSocket ? R : never;
export type chainOptions = [fetchOptions[0], fetchOptions[1] & { websocket?: websocketOptions }] | [fetchOptions[0]];
export type FetchFunction = (query: string, variables?: Record<string, unknown>) => Promise<any>;
export type SubscriptionFunction = (query: string, variables?: Record<string, unknown>) => any;
type NotUndefined<T> = T extends undefined ? never : T;
export type ResolverType<F> = NotUndefined<F extends [infer ARGS, any] ? ARGS : undefined>;

export type OperationOptions = {
  operationName?: string;
};

export type ScalarCoder = Record<string, (s: unknown) => string>;

export interface GraphQLResponse {
  data?: Record<string, any>;
  errors?: Array<{
    message: string;
  }>;
}
export class GraphQLError extends Error {
  constructor(public response: GraphQLResponse) {
    super(response.errors?.[0]?.message || 'GraphQL Response Error');
    console.error(response);
  }
  toString() {
    return 'GraphQL Response Error';
  }
}
export type GenericOperation<O> = O extends keyof typeof Ops ? (typeof Ops)[O] : never;
export type ThunderGraphQLOptions<SCLR extends ScalarDefinition> = {
  scalars?: SCLR | ScalarCoders;
};

const ExtractScalar = (mappedParts: string[], returns: ReturnTypesType): `scalar.${string}` | undefined => {
  if (mappedParts.length === 0) {
    return;
  }
  const oKey = mappedParts[0];
  const returnP1 = returns[oKey];
  if (typeof returnP1 === 'object') {
    const returnP2 = returnP1[mappedParts[1]];
    if (returnP2) {
      return ExtractScalar([returnP2, ...mappedParts.slice(2)], returns);
    }
    return undefined;
  }
  return returnP1 as `scalar.${string}` | undefined;
};

export const PrepareScalarPaths = ({ ops, returns }: { returns: ReturnTypesType; ops: Operations }) => {
  const ibb = (
    k: string,
    originalKey: string,
    o: InputValueType | VType,
    p: string[] = [],
    pOriginals: string[] = [],
    root = true,
  ): { [x: string]: `scalar.${string}` } | undefined => {
    if (!o) {
      return;
    }
    if (typeof o === 'boolean' || typeof o === 'number' || typeof o === 'string') {
      const extractionArray = [...pOriginals, originalKey];
      const isScalar = ExtractScalar(extractionArray, returns);
      if (isScalar?.startsWith('scalar')) {
        const partOfTree = {
          [[...p, k].join(SEPARATOR)]: isScalar,
        };
        return partOfTree;
      }
      return {};
    }
    if (Array.isArray(o)) {
      return ibb(k, k, o[1], p, pOriginals, false);
    }
    if (k === '__alias') {
      return Object.entries(o)
        .map(([alias, objectUnderAlias]) => {
          if (typeof objectUnderAlias !== 'object' || Array.isArray(objectUnderAlias)) {
            throw new Error(
              'Invalid alias it should be __alias:{ YOUR_ALIAS_NAME: { OPERATION_NAME: { ...selectors }}}',
            );
          }
          const operationName = Object.keys(objectUnderAlias)[0];
          const operation = objectUnderAlias[operationName];
          return ibb(alias, operationName, operation, p, pOriginals, false);
        })
        .reduce((a, b) => ({
          ...a,
          ...b,
        }));
    }
    const keyName = root ? ops[k] : k;
    return Object.entries(o)
      .filter(([k]) => k !== '__directives')
      .map(([k, v]) => {
        // Inline fragments shouldn't be added to the path as they aren't a field
        const isInlineFragment = originalKey.match(/^...\s*on/) != null;
        return ibb(
          k,
          k,
          v,
          isInlineFragment ? p : [...p, purifyGraphQLKey(keyName || k)],
          isInlineFragment ? pOriginals : [...pOriginals, purifyGraphQLKey(originalKey)],
          false,
        );
      })
      .reduce((a, b) => ({
        ...a,
        ...b,
      }));
  };
  return ibb;
};

export const purifyGraphQLKey = (k: string) => k.replace(/\([^)]*\)/g, '').replace(/^[^:]*\:/g, '');

const mapPart = (p: string) => {
  const [isArg, isField] = p.split('<>');
  if (isField) {
    return {
      v: isField,
      __type: 'field',
    } as const;
  }
  return {
    v: isArg,
    __type: 'arg',
  } as const;
};

type Part = ReturnType<typeof mapPart>;

export const ResolveFromPath = (props: AllTypesPropsType, returns: ReturnTypesType, ops: Operations) => {
  const ResolvePropsType = (mappedParts: Part[]) => {
    const oKey = ops[mappedParts[0].v];
    const propsP1 = oKey ? props[oKey] : props[mappedParts[0].v];
    if (propsP1 === 'enum' && mappedParts.length === 1) {
      return 'enum';
    }
    if (typeof propsP1 === 'string' && propsP1.startsWith('scalar.') && mappedParts.length === 1) {
      return propsP1;
    }
    if (typeof propsP1 === 'object') {
      if (mappedParts.length < 2) {
        return 'not';
      }
      const propsP2 = propsP1[mappedParts[1].v];
      if (typeof propsP2 === 'string') {
        return rpp(
          `${propsP2}${SEPARATOR}${mappedParts
            .slice(2)
            .map((mp) => mp.v)
            .join(SEPARATOR)}`,
        );
      }
      if (typeof propsP2 === 'object') {
        if (mappedParts.length < 3) {
          return 'not';
        }
        const propsP3 = propsP2[mappedParts[2].v];
        if (propsP3 && mappedParts[2].__type === 'arg') {
          return rpp(
            `${propsP3}${SEPARATOR}${mappedParts
              .slice(3)
              .map((mp) => mp.v)
              .join(SEPARATOR)}`,
          );
        }
      }
    }
  };
  const ResolveReturnType = (mappedParts: Part[]) => {
    if (mappedParts.length === 0) {
      return 'not';
    }
    const oKey = ops[mappedParts[0].v];
    const returnP1 = oKey ? returns[oKey] : returns[mappedParts[0].v];
    if (typeof returnP1 === 'object') {
      if (mappedParts.length < 2) return 'not';
      const returnP2 = returnP1[mappedParts[1].v];
      if (returnP2) {
        return rpp(
          `${returnP2}${SEPARATOR}${mappedParts
            .slice(2)
            .map((mp) => mp.v)
            .join(SEPARATOR)}`,
        );
      }
    }
  };
  const rpp = (path: string): 'enum' | 'not' | `scalar.${string}` => {
    const parts = path.split(SEPARATOR).filter((l) => l.length > 0);
    const mappedParts = parts.map(mapPart);
    const propsP1 = ResolvePropsType(mappedParts);
    if (propsP1) {
      return propsP1;
    }
    const returnP1 = ResolveReturnType(mappedParts);
    if (returnP1) {
      return returnP1;
    }
    return 'not';
  };
  return rpp;
};

export const InternalArgsBuilt = ({
  props,
  ops,
  returns,
  scalars,
  vars,
}: {
  props: AllTypesPropsType;
  returns: ReturnTypesType;
  ops: Operations;
  scalars?: ScalarDefinition;
  vars: Array<{ name: string; graphQLType: string }>;
}) => {
  const arb = (a: ZeusArgsType, p = '', root = true): string => {
    if (typeof a === 'string') {
      if (a.startsWith(START_VAR_NAME)) {
        const [varName, graphQLType] = a.replace(START_VAR_NAME, '$').split(GRAPHQL_TYPE_SEPARATOR);
        const v = vars.find((v) => v.name === varName);
        if (!v) {
          vars.push({
            name: varName,
            graphQLType,
          });
        } else {
          if (v.graphQLType !== graphQLType) {
            throw new Error(
              `Invalid variable exists with two different GraphQL Types, "${v.graphQLType}" and ${graphQLType}`,
            );
          }
        }
        return varName;
      }
    }
    const checkType = ResolveFromPath(props, returns, ops)(p);
    if (checkType.startsWith('scalar.')) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const [_, ...splittedScalar] = checkType.split('.');
      const scalarKey = splittedScalar.join('.');
      return (scalars?.[scalarKey]?.encode?.(a) as string) || JSON.stringify(a);
    }
    if (Array.isArray(a)) {
      return `[${a.map((arr) => arb(arr, p, false)).join(', ')}]`;
    }
    if (typeof a === 'string') {
      if (checkType === 'enum') {
        return a;
      }
      return `${JSON.stringify(a)}`;
    }
    if (typeof a === 'object') {
      if (a === null) {
        return `null`;
      }
      const returnedObjectString = Object.entries(a)
        .filter(([, v]) => typeof v !== 'undefined')
        .map(([k, v]) => `${k}: ${arb(v, [p, k].join(SEPARATOR), false)}`)
        .join(',\n');
      if (!root) {
        return `{${returnedObjectString}}`;
      }
      return returnedObjectString;
    }
    return `${a}`;
  };
  return arb;
};

export const resolverFor = <X, T extends keyof ResolverInputTypes, Z extends keyof ResolverInputTypes[T]>(
  _type: T,
  _field: Z,
  fn: (
    args: Required<ResolverInputTypes[T]>[Z] extends [infer Input, any] ? Input : any,
    source: any,
  ) => Z extends keyof ModelTypes[T] ? ModelTypes[T][Z] | Promise<ModelTypes[T][Z]> | X : never,
) => fn as (args?: any, source?: any) => ReturnType<typeof fn>;

export type UnwrapPromise<T> = T extends Promise<infer R> ? R : T;
export type ZeusState<T extends (...args: any[]) => Promise<any>> = NonNullable<UnwrapPromise<ReturnType<T>>>;
export type ZeusHook<
  T extends (...args: any[]) => Record<string, (...args: any[]) => Promise<any>>,
  N extends keyof ReturnType<T>,
> = ZeusState<ReturnType<T>[N]>;

export type WithTypeNameValue<T> = T & {
  __typename?: boolean;
  __directives?: string;
};
export type AliasType<T> = WithTypeNameValue<T> & {
  __alias?: Record<string, WithTypeNameValue<T>>;
};
type DeepAnify<T> = {
  [P in keyof T]?: any;
};
type IsPayLoad<T> = T extends [any, infer PayLoad] ? PayLoad : T;
export type ScalarDefinition = Record<string, ScalarResolver>;

type IsScalar<S, SCLR extends ScalarDefinition> = S extends 'scalar' & { name: infer T }
  ? T extends keyof SCLR
    ? SCLR[T]['decode'] extends (s: unknown) => unknown
      ? ReturnType<SCLR[T]['decode']>
      : unknown
    : unknown
  : S extends Array<infer R>
  ? Array<IsScalar<R, SCLR>>
  : S;

type IsArray<T, U, SCLR extends ScalarDefinition> = T extends Array<infer R>
  ? InputType<R, U, SCLR>[]
  : InputType<T, U, SCLR>;
type FlattenArray<T> = T extends Array<infer R> ? R : T;
type BaseZeusResolver = boolean | 1 | string | Variable<any, string>;

type IsInterfaced<SRC extends DeepAnify<DST>, DST, SCLR extends ScalarDefinition> = FlattenArray<SRC> extends
  | ZEUS_INTERFACES
  | ZEUS_UNIONS
  ? {
      [P in keyof SRC]: SRC[P] extends '__union' & infer R
        ? P extends keyof DST
          ? IsArray<R, '__typename' extends keyof DST ? DST[P] & { __typename: true } : DST[P], SCLR>
          : IsArray<R, '__typename' extends keyof DST ? { __typename: true } : Record<string, never>, SCLR>
        : never;
    }[keyof SRC] & {
      [P in keyof Omit<
        Pick<
          SRC,
          {
            [P in keyof DST]: SRC[P] extends '__union' & infer _R ? never : P;
          }[keyof DST]
        >,
        '__typename'
      >]: IsPayLoad<DST[P]> extends BaseZeusResolver ? IsScalar<SRC[P], SCLR> : IsArray<SRC[P], DST[P], SCLR>;
    }
  : {
      [P in keyof Pick<SRC, keyof DST>]: IsPayLoad<DST[P]> extends BaseZeusResolver
        ? IsScalar<SRC[P], SCLR>
        : IsArray<SRC[P], DST[P], SCLR>;
    };

export type MapType<SRC, DST, SCLR extends ScalarDefinition> = SRC extends DeepAnify<DST>
  ? IsInterfaced<SRC, DST, SCLR>
  : never;
// eslint-disable-next-line @typescript-eslint/ban-types
export type InputType<SRC, DST, SCLR extends ScalarDefinition = {}> = IsPayLoad<DST> extends { __alias: infer R }
  ? {
      [P in keyof R]: MapType<SRC, R[P], SCLR>[keyof MapType<SRC, R[P], SCLR>];
    } & MapType<SRC, Omit<IsPayLoad<DST>, '__alias'>, SCLR>
  : MapType<SRC, IsPayLoad<DST>, SCLR>;
export type SubscriptionToGraphQL<Z, T, SCLR extends ScalarDefinition> = {
  ws: WebSocket;
  on: (fn: (args: InputType<T, Z, SCLR>) => void) => void;
  off: (fn: (e: { data?: InputType<T, Z, SCLR>; code?: number; reason?: string; message?: string }) => void) => void;
  error: (fn: (e: { data?: InputType<T, Z, SCLR>; errors?: string[] }) => void) => void;
  open: () => void;
};

// eslint-disable-next-line @typescript-eslint/ban-types
export type FromSelector<SELECTOR, NAME extends keyof GraphQLTypes, SCLR extends ScalarDefinition = {}> = InputType<
  GraphQLTypes[NAME],
  SELECTOR,
  SCLR
>;

export type ScalarResolver = {
  encode?: (s: unknown) => string;
  decode?: (s: unknown) => unknown;
};

export type SelectionFunction<V> = <Z extends V>(
  t: Z & {
    [P in keyof Z]: P extends keyof V ? Z[P] : never;
  },
) => Z;

type BuiltInVariableTypes = {
  ['String']: string;
  ['Int']: number;
  ['Float']: number;
  ['Boolean']: boolean;
};
type AllVariableTypes = keyof BuiltInVariableTypes | keyof ZEUS_VARIABLES;
type VariableRequired<T extends string> = `${T}!` | T | `[${T}]` | `[${T}]!` | `[${T}!]` | `[${T}!]!`;
type VR<T extends string> = VariableRequired<VariableRequired<T>>;

export type GraphQLVariableType = VR<AllVariableTypes>;

type ExtractVariableTypeString<T extends string> = T extends VR<infer R1>
  ? R1 extends VR<infer R2>
    ? R2 extends VR<infer R3>
      ? R3 extends VR<infer R4>
        ? R4 extends VR<infer R5>
          ? R5
          : R4
        : R3
      : R2
    : R1
  : T;

type DecomposeType<T, Type> = T extends `[${infer R}]`
  ? Array<DecomposeType<R, Type>> | undefined
  : T extends `${infer R}!`
  ? NonNullable<DecomposeType<R, Type>>
  : Type | undefined;

type ExtractTypeFromGraphQLType<T extends string> = T extends keyof ZEUS_VARIABLES
  ? ZEUS_VARIABLES[T]
  : T extends keyof BuiltInVariableTypes
  ? BuiltInVariableTypes[T]
  : any;

export type GetVariableType<T extends string> = DecomposeType<
  T,
  ExtractTypeFromGraphQLType<ExtractVariableTypeString<T>>
>;

type UndefinedKeys<T> = {
  [K in keyof T]-?: T[K] extends NonNullable<T[K]> ? never : K;
}[keyof T];

type WithNullableKeys<T> = Pick<T, UndefinedKeys<T>>;
type WithNonNullableKeys<T> = Omit<T, UndefinedKeys<T>>;

type OptionalKeys<T> = {
  [P in keyof T]?: T[P];
};

export type WithOptionalNullables<T> = OptionalKeys<WithNullableKeys<T>> & WithNonNullableKeys<T>;

export type ComposableSelector<T extends keyof ValueTypes> = ReturnType<SelectionFunction<ValueTypes[T]>>;

export type Variable<T extends GraphQLVariableType, Name extends string> = {
  ' __zeus_name': Name;
  ' __zeus_type': T;
};

export type ExtractVariablesDeep<Query> = Query extends Variable<infer VType, infer VName>
  ? { [key in VName]: GetVariableType<VType> }
  : Query extends string | number | boolean | Array<string | number | boolean>
  ? // eslint-disable-next-line @typescript-eslint/ban-types
    {}
  : UnionToIntersection<{ [K in keyof Query]: WithOptionalNullables<ExtractVariablesDeep<Query[K]>> }[keyof Query]>;

export type ExtractVariables<Query> = Query extends Variable<infer VType, infer VName>
  ? { [key in VName]: GetVariableType<VType> }
  : Query extends [infer Inputs, infer Outputs]
  ? ExtractVariablesDeep<Inputs> & ExtractVariables<Outputs>
  : Query extends string | number | boolean | Array<string | number | boolean>
  ? // eslint-disable-next-line @typescript-eslint/ban-types
    {}
  : UnionToIntersection<{ [K in keyof Query]: WithOptionalNullables<ExtractVariables<Query[K]>> }[keyof Query]>;

type UnionToIntersection<U> = (U extends any ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

export const START_VAR_NAME = `$ZEUS_VAR`;
export const GRAPHQL_TYPE_SEPARATOR = `__$GRAPHQL__`;

export const $ = <Type extends GraphQLVariableType, Name extends string>(name: Name, graphqlType: Type) => {
  return (START_VAR_NAME + name + GRAPHQL_TYPE_SEPARATOR + graphqlType) as unknown as Variable<Type, Name>;
};
type ZEUS_INTERFACES = GraphQLTypes["Document"]
export type ScalarCoders = {
	DateTime?: ScalarResolver;
	JSON?: ScalarResolver;
	Date?: ScalarResolver;
	ID?: ScalarResolver;
}
type ZEUS_UNIONS = never

export type ValueTypes = {
    ["RootQuery"]: AliasType<{
SanityImageAsset?: [{	/** SanityImageAsset document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["SanityImageAsset"]],
SanityFileAsset?: [{	/** SanityFileAsset document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["SanityFileAsset"]],
EventRental?: [{	/** EventRental document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["EventRental"]],
PrayerRequest?: [{	/** PrayerRequest document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["PrayerRequest"]],
GiftAssessment?: [{	/** GiftAssessment document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["GiftAssessment"]],
VisitorFeedback?: [{	/** VisitorFeedback document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["VisitorFeedback"]],
MinistryConnection?: [{	/** MinistryConnection document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["MinistryConnection"]],
AccessibilityRequest?: [{	/** AccessibilityRequest document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["AccessibilityRequest"]],
NextGenGuardianInquiry?: [{	/** NextGenGuardianInquiry document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["NextGenGuardianInquiry"]],
WeExperienceRegistration?: [{	/** WeExperienceRegistration document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["WeExperienceRegistration"]],
Contact?: [{	/** Contact document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Contact"]],
Event?: [{	/** Event document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Event"]],
Leader?: [{	/** Leader document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Leader"]],
DeepDive?: [{	/** DeepDive document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["DeepDive"]],
Ministry?: [{	/** Ministry document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Ministry"]],
PromoBanner?: [{	/** PromoBanner document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["PromoBanner"]],
Testimonial?: [{	/** Testimonial document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Testimonial"]],
Resource?: [{	/** Resource document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Resource"]],
Document?: [{	/** Document document ID */
	id: ValueTypes["ID"] | Variable<any, string>},ValueTypes["Document"]],
allSanityImageAsset?: [{	where?: ValueTypes["SanityImageAssetFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["SanityImageAssetSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["SanityImageAsset"]],
allSanityFileAsset?: [{	where?: ValueTypes["SanityFileAssetFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["SanityFileAssetSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["SanityFileAsset"]],
allEventRental?: [{	where?: ValueTypes["EventRentalFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["EventRentalSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["EventRental"]],
allPrayerRequest?: [{	where?: ValueTypes["PrayerRequestFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["PrayerRequestSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["PrayerRequest"]],
allGiftAssessment?: [{	where?: ValueTypes["GiftAssessmentFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["GiftAssessmentSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["GiftAssessment"]],
allVisitorFeedback?: [{	where?: ValueTypes["VisitorFeedbackFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["VisitorFeedbackSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["VisitorFeedback"]],
allMinistryConnection?: [{	where?: ValueTypes["MinistryConnectionFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["MinistryConnectionSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["MinistryConnection"]],
allAccessibilityRequest?: [{	where?: ValueTypes["AccessibilityRequestFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["AccessibilityRequestSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["AccessibilityRequest"]],
allNextGenGuardianInquiry?: [{	where?: ValueTypes["NextGenGuardianInquiryFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["NextGenGuardianInquirySorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["NextGenGuardianInquiry"]],
allWeExperienceRegistration?: [{	where?: ValueTypes["WeExperienceRegistrationFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["WeExperienceRegistrationSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["WeExperienceRegistration"]],
allContact?: [{	where?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["ContactSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Contact"]],
allEvent?: [{	where?: ValueTypes["EventFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["EventSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Event"]],
allLeader?: [{	where?: ValueTypes["LeaderFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["LeaderSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Leader"]],
allDeepDive?: [{	where?: ValueTypes["DeepDiveFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["DeepDiveSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["DeepDive"]],
allMinistry?: [{	where?: ValueTypes["MinistryFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["MinistrySorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Ministry"]],
allPromoBanner?: [{	where?: ValueTypes["PromoBannerFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["PromoBannerSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["PromoBanner"]],
allTestimonial?: [{	where?: ValueTypes["TestimonialFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["TestimonialSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Testimonial"]],
allResource?: [{	where?: ValueTypes["ResourceFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["ResourceSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Resource"]],
allDocument?: [{	where?: ValueTypes["DocumentFilter"] | undefined | null | Variable<any, string>,	sort?: Array<ValueTypes["DocumentSorting"]> | undefined | null | Variable<any, string>,	/** Max documents to return */
	limit?: number | undefined | null | Variable<any, string>,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null | Variable<any, string>},ValueTypes["Document"]],
		__typename?: boolean | `@${string}`,
	['...on RootQuery']?: Omit<ValueTypes["RootQuery"], "...on RootQuery">
}>;
	["SanityImageAsset"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	originalFilename?:boolean | `@${string}`,
	label?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	altText?:boolean | `@${string}`,
	sha1hash?:boolean | `@${string}`,
	extension?:boolean | `@${string}`,
	mimeType?:boolean | `@${string}`,
	size?:boolean | `@${string}`,
	assetId?:boolean | `@${string}`,
	uploadId?:boolean | `@${string}`,
	path?:boolean | `@${string}`,
	url?:boolean | `@${string}`,
	metadata?:ValueTypes["SanityImageMetadata"],
	source?:ValueTypes["SanityAssetSourceData"],
		__typename?: boolean | `@${string}`,
	['...on SanityImageAsset']?: Omit<ValueTypes["SanityImageAsset"], "...on SanityImageAsset">
}>;
	/** A Sanity document */
["Document"]:AliasType<{
		/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`;
		['...on SanityImageAsset']?: Omit<ValueTypes["SanityImageAsset"],keyof ValueTypes["Document"]>;
		['...on SanityFileAsset']?: Omit<ValueTypes["SanityFileAsset"],keyof ValueTypes["Document"]>;
		['...on EventRental']?: Omit<ValueTypes["EventRental"],keyof ValueTypes["Document"]>;
		['...on Contact']?: Omit<ValueTypes["Contact"],keyof ValueTypes["Document"]>;
		['...on PrayerRequest']?: Omit<ValueTypes["PrayerRequest"],keyof ValueTypes["Document"]>;
		['...on GiftAssessment']?: Omit<ValueTypes["GiftAssessment"],keyof ValueTypes["Document"]>;
		['...on VisitorFeedback']?: Omit<ValueTypes["VisitorFeedback"],keyof ValueTypes["Document"]>;
		['...on MinistryConnection']?: Omit<ValueTypes["MinistryConnection"],keyof ValueTypes["Document"]>;
		['...on AccessibilityRequest']?: Omit<ValueTypes["AccessibilityRequest"],keyof ValueTypes["Document"]>;
		['...on NextGenGuardianInquiry']?: Omit<ValueTypes["NextGenGuardianInquiry"],keyof ValueTypes["Document"]>;
		['...on WeExperienceRegistration']?: Omit<ValueTypes["WeExperienceRegistration"],keyof ValueTypes["Document"]>;
		['...on Event']?: Omit<ValueTypes["Event"],keyof ValueTypes["Document"]>;
		['...on Ministry']?: Omit<ValueTypes["Ministry"],keyof ValueTypes["Document"]>;
		['...on Leader']?: Omit<ValueTypes["Leader"],keyof ValueTypes["Document"]>;
		['...on Resource']?: Omit<ValueTypes["Resource"],keyof ValueTypes["Document"]>;
		['...on DeepDive']?: Omit<ValueTypes["DeepDive"],keyof ValueTypes["Document"]>;
		['...on PromoBanner']?: Omit<ValueTypes["PromoBanner"],keyof ValueTypes["Document"]>;
		['...on Testimonial']?: Omit<ValueTypes["Testimonial"],keyof ValueTypes["Document"]>;
		__typename?: boolean | `@${string}`
}>;
	/** A date-time string at UTC, such as 2007-12-03T10:15:30Z, compliant with the `date-time` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["DateTime"]:unknown;
	["SanityImageMetadata"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	location?:ValueTypes["Geopoint"],
	dimensions?:ValueTypes["SanityImageDimensions"],
	palette?:ValueTypes["SanityImagePalette"],
	lqip?:boolean | `@${string}`,
	blurHash?:boolean | `@${string}`,
	hasAlpha?:boolean | `@${string}`,
	isOpaque?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityImageMetadata']?: Omit<ValueTypes["SanityImageMetadata"], "...on SanityImageMetadata">
}>;
	["Geopoint"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	lat?:boolean | `@${string}`,
	lng?:boolean | `@${string}`,
	alt?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Geopoint']?: Omit<ValueTypes["Geopoint"], "...on Geopoint">
}>;
	["SanityImageDimensions"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	height?:boolean | `@${string}`,
	width?:boolean | `@${string}`,
	aspectRatio?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityImageDimensions']?: Omit<ValueTypes["SanityImageDimensions"], "...on SanityImageDimensions">
}>;
	["SanityImagePalette"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	darkMuted?:ValueTypes["SanityImagePaletteSwatch"],
	lightVibrant?:ValueTypes["SanityImagePaletteSwatch"],
	darkVibrant?:ValueTypes["SanityImagePaletteSwatch"],
	vibrant?:ValueTypes["SanityImagePaletteSwatch"],
	dominant?:ValueTypes["SanityImagePaletteSwatch"],
	lightMuted?:ValueTypes["SanityImagePaletteSwatch"],
	muted?:ValueTypes["SanityImagePaletteSwatch"],
		__typename?: boolean | `@${string}`,
	['...on SanityImagePalette']?: Omit<ValueTypes["SanityImagePalette"], "...on SanityImagePalette">
}>;
	["SanityImagePaletteSwatch"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	background?:boolean | `@${string}`,
	foreground?:boolean | `@${string}`,
	population?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityImagePaletteSwatch']?: Omit<ValueTypes["SanityImagePaletteSwatch"], "...on SanityImagePaletteSwatch">
}>;
	["SanityAssetSourceData"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	/** A canonical name for the source this asset is originating from */
	name?:boolean | `@${string}`,
	/** The unique ID for the asset within the originating source so you can programatically find back to it */
	id?:boolean | `@${string}`,
	/** A URL to find more information about this asset in the originating source */
	url?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityAssetSourceData']?: Omit<ValueTypes["SanityAssetSourceData"], "...on SanityAssetSourceData">
}>;
	["SanityFileAsset"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	originalFilename?:boolean | `@${string}`,
	label?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	altText?:boolean | `@${string}`,
	sha1hash?:boolean | `@${string}`,
	extension?:boolean | `@${string}`,
	mimeType?:boolean | `@${string}`,
	size?:boolean | `@${string}`,
	assetId?:boolean | `@${string}`,
	uploadId?:boolean | `@${string}`,
	path?:boolean | `@${string}`,
	url?:boolean | `@${string}`,
	source?:ValueTypes["SanityAssetSourceData"],
		__typename?: boolean | `@${string}`,
	['...on SanityFileAsset']?: Omit<ValueTypes["SanityFileAsset"], "...on SanityFileAsset">
}>;
	["EventRental"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	purpose_for_rental?:boolean | `@${string}`,
	describe_your_event?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	company_name?:boolean | `@${string}`,
	company_phone?:boolean | `@${string}`,
	referred?:boolean | `@${string}`,
	referred_by?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on EventRental']?: Omit<ValueTypes["EventRental"], "...on EventRental">
}>;
	["Contact"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	first_name?:boolean | `@${string}`,
	last_name?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Contact']?: Omit<ValueTypes["Contact"], "...on Contact">
}>;
	["PrayerRequest"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	request_email_back?:boolean | `@${string}`,
	request?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on PrayerRequest']?: Omit<ValueTypes["PrayerRequest"], "...on PrayerRequest">
}>;
	["GiftAssessment"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	dominate_gifts?:boolean | `@${string}`,
	subordinate_gifts?:boolean | `@${string}`,
	ministries_involved_in?:boolean | `@${string}`,
	change_in_ministry?:boolean | `@${string}`,
	lay_or_clergy?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on GiftAssessment']?: Omit<ValueTypes["GiftAssessment"], "...on GiftAssessment">
}>;
	["VisitorFeedback"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	feedback?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on VisitorFeedback']?: Omit<ValueTypes["VisitorFeedback"], "...on VisitorFeedback">
}>;
	["MinistryConnection"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	ministry_interests?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on MinistryConnection']?: Omit<ValueTypes["MinistryConnection"], "...on MinistryConnection">
}>;
	["AccessibilityRequest"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	page_url?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	assistance_requested?:boolean | `@${string}`,
	status?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on AccessibilityRequest']?: Omit<ValueTypes["AccessibilityRequest"], "...on AccessibilityRequest">
}>;
	["NextGenGuardianInquiry"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	questions?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on NextGenGuardianInquiry']?: Omit<ValueTypes["NextGenGuardianInquiry"], "...on NextGenGuardianInquiry">
}>;
	["WeExperienceRegistration"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	participants?:ValueTypes["Contact"],
	childcare_needed?:boolean | `@${string}`,
	attending_children?:boolean | `@${string}`,
	additional_notes?:boolean | `@${string}`,
	event_name?:boolean | `@${string}`,
	event_date?:boolean | `@${string}`,
	event_id?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on WeExperienceRegistration']?: Omit<ValueTypes["WeExperienceRegistration"], "...on WeExperienceRegistration">
}>;
	["Event"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ValueTypes["LocalizedString"],
	description?:ValueTypes["LocalizedText"],
	start_date_time?:boolean | `@${string}`,
	end_date_time?:boolean | `@${string}`,
	categories?:boolean | `@${string}`,
	image?:ValueTypes["ImageContent"],
	location?:ValueTypes["Location"],
	ministry?:ValueTypes["Ministry"],
	organization?:boolean | `@${string}`,
	registration_enabled?:boolean | `@${string}`,
	registration_deadline?:boolean | `@${string}`,
	cost?:ValueTypes["LocalizedString"],
	link?:ValueTypes["Link"],
	signup_instructions?:ValueTypes["LocalizedText"],
	help_needed?:ValueTypes["LocalizedString"],
	additional_notes?:ValueTypes["LocalizedText"],
		__typename?: boolean | `@${string}`,
	['...on Event']?: Omit<ValueTypes["Event"], "...on Event">
}>;
	["LocalizedString"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	en?:boolean | `@${string}`,
	es?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on LocalizedString']?: Omit<ValueTypes["LocalizedString"], "...on LocalizedString">
}>;
	["LocalizedText"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	en?:boolean | `@${string}`,
	es?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on LocalizedText']?: Omit<ValueTypes["LocalizedText"], "...on LocalizedText">
}>;
	["ImageContent"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	src?:ValueTypes["Image"],
	alt?:ValueTypes["LocalizedString"],
		__typename?: boolean | `@${string}`,
	['...on ImageContent']?: Omit<ValueTypes["ImageContent"], "...on ImageContent">
}>;
	["Image"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	asset?:ValueTypes["SanityImageAsset"],
	media?:ValueTypes["GlobalDocumentReference"],
	hotspot?:ValueTypes["SanityImageHotspot"],
	crop?:ValueTypes["SanityImageCrop"],
		__typename?: boolean | `@${string}`,
	['...on Image']?: Omit<ValueTypes["Image"], "...on Image">
}>;
	["GlobalDocumentReference"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	_ref?:boolean | `@${string}`,
	_weak?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on GlobalDocumentReference']?: Omit<ValueTypes["GlobalDocumentReference"], "...on GlobalDocumentReference">
}>;
	["SanityImageHotspot"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	x?:boolean | `@${string}`,
	y?:boolean | `@${string}`,
	height?:boolean | `@${string}`,
	width?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityImageHotspot']?: Omit<ValueTypes["SanityImageHotspot"], "...on SanityImageHotspot">
}>;
	["SanityImageCrop"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	top?:boolean | `@${string}`,
	bottom?:boolean | `@${string}`,
	left?:boolean | `@${string}`,
	right?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on SanityImageCrop']?: Omit<ValueTypes["SanityImageCrop"], "...on SanityImageCrop">
}>;
	["Location"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	name?:boolean | `@${string}`,
	address?:boolean | `@${string}`,
	city?:boolean | `@${string}`,
	state?:boolean | `@${string}`,
	zip?:boolean | `@${string}`,
	/** e.g., "Room 204", "Fellowship Hall", "Building B, 2nd floor" */
	sublocation?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Location']?: Omit<ValueTypes["Location"], "...on Location">
}>;
	["Ministry"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ValueTypes["LocalizedString"],
	slug?:ValueTypes["Slug"],
	scripture?:ValueTypes["Scripture"],
	description?:ValueTypes["LocalizedPortableText"],
	coordinators?:ValueTypes["Leader"],
	coach?:ValueTypes["Leader"],
	image?:ValueTypes["ImageContent"],
	resources?:ValueTypes["Resource"],
		__typename?: boolean | `@${string}`,
	['...on Ministry']?: Omit<ValueTypes["Ministry"], "...on Ministry">
}>;
	["Slug"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	current?:boolean | `@${string}`,
	source?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Slug']?: Omit<ValueTypes["Slug"], "...on Slug">
}>;
	["Scripture"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	passage?:ValueTypes["LocalizedText"],
	verse?:ValueTypes["LocalizedString"],
		__typename?: boolean | `@${string}`,
	['...on Scripture']?: Omit<ValueTypes["Scripture"], "...on Scripture">
}>;
	["LocalizedPortableText"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	enRaw?:boolean | `@${string}`,
	esRaw?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on LocalizedPortableText']?: Omit<ValueTypes["LocalizedPortableText"], "...on LocalizedPortableText">
}>;
	/** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
["JSON"]:unknown;
	["Leader"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	position?:ValueTypes["LocalizedString"],
	category?:boolean | `@${string}`,
	description?:ValueTypes["LocalizedText"],
	image?:ValueTypes["Image"],
	video?:ValueTypes["File"],
		__typename?: boolean | `@${string}`,
	['...on Leader']?: Omit<ValueTypes["Leader"], "...on Leader">
}>;
	["File"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	asset?:ValueTypes["SanityFileAsset"],
	media?:ValueTypes["GlobalDocumentReference"],
		__typename?: boolean | `@${string}`,
	['...on File']?: Omit<ValueTypes["File"], "...on File">
}>;
	["Resource"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	title?:ValueTypes["LocalizedString"],
	type?:boolean | `@${string}`,
	description?:ValueTypes["LocalizedText"],
	category?:boolean | `@${string}`,
	file?:ValueTypes["File"],
	url?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	address?:ValueTypes["Location"],
	/** Toggle to hide the resource from the website without deleting it. */
	is_active?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Resource']?: Omit<ValueTypes["Resource"], "...on Resource">
}>;
	["Link"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	label?:ValueTypes["LocalizedString"],
	type?:boolean | `@${string}`,
	page?:boolean | `@${string}`,
	/** Example: https://example.com */
	url?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	new_tab?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Link']?: Omit<ValueTypes["Link"], "...on Link">
}>;
	["DeepDive"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ValueTypes["LocalizedString"],
	slug?:ValueTypes["Slug"],
	description?:ValueTypes["LocalizedPortableText"],
	instructors?:ValueTypes["Leader"],
	image?:ValueTypes["ImageContent"],
	start_date?:boolean | `@${string}`,
	end_date?:boolean | `@${string}`,
	required_materials?:ValueTypes["LocalizedString"],
	meeting_details?:ValueTypes["MeetingDetails"],
	/** Is this course actively accepting new Students? */
	accepting_new_students?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on DeepDive']?: Omit<ValueTypes["DeepDive"], "...on DeepDive">
}>;
	/** A date string, such as 2007-12-03, compliant with the `full-date` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["Date"]:unknown;
	["MeetingDetails"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	day?:boolean | `@${string}`,
	/** Example: 7:00 PM */
	time?:boolean | `@${string}`,
	attendance_type?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on MeetingDetails']?: Omit<ValueTypes["MeetingDetails"], "...on MeetingDetails">
}>;
	["PromoBanner"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	header?:ValueTypes["LocalizedString"],
	title?:ValueTypes["LocalizedString"],
	description?:ValueTypes["LocalizedText"],
	link?:ValueTypes["Link"],
	image?:ValueTypes["ImageContent"],
	video?:ValueTypes["File"],
		__typename?: boolean | `@${string}`,
	['...on PromoBanner']?: Omit<ValueTypes["PromoBanner"], "...on PromoBanner">
}>;
	["Testimonial"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ValueTypes["Contact"],
	/** Select a position this person belongs to. */
	position?:boolean | `@${string}`,
	main_point?:ValueTypes["LocalizedText"],
	statement?:ValueTypes["LocalizedText"],
	image?:ValueTypes["Image"],
		__typename?: boolean | `@${string}`,
	['...on Testimonial']?: Omit<ValueTypes["Testimonial"], "...on Testimonial">
}>;
	["SanityImageAssetFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	originalFilename?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	altText?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	sha1hash?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	extension?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	mimeType?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	size?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	assetId?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	uploadId?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	path?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	metadata?: ValueTypes["SanityImageMetadataFilter"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["SanityAssetSourceDataFilter"] | undefined | null | Variable<any, string>
};
	["Sanity_DocumentFilter"]: {
	/** All documents referencing the given document ID. */
	references?: ValueTypes["ID"] | undefined | null | Variable<any, string>,
	/** All documents that are drafts. */
	is_draft?: boolean | undefined | null | Variable<any, string>
};
	["IDFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ValueTypes["ID"] | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: ValueTypes["ID"] | undefined | null | Variable<any, string>,
	/** Checks if the value matches the given word/words. */
	matches?: ValueTypes["ID"] | undefined | null | Variable<any, string>,
	in?: Array<ValueTypes["ID"]> | undefined | null | Variable<any, string>,
	nin?: Array<ValueTypes["ID"]> | undefined | null | Variable<any, string>
};
	["StringFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: string | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: string | undefined | null | Variable<any, string>,
	/** Checks if the value matches the given word/words. */
	matches?: string | undefined | null | Variable<any, string>,
	in?: Array<string> | undefined | null | Variable<any, string>,
	nin?: Array<string> | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["DatetimeFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than the given input. */
	gt?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than the given input. */
	lt?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ValueTypes["DateTime"] | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["FloatFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["SanityImageMetadataFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	location?: ValueTypes["GeopointFilter"] | undefined | null | Variable<any, string>,
	dimensions?: ValueTypes["SanityImageDimensionsFilter"] | undefined | null | Variable<any, string>,
	palette?: ValueTypes["SanityImagePaletteFilter"] | undefined | null | Variable<any, string>,
	lqip?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	blurHash?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	hasAlpha?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>,
	isOpaque?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>
};
	["GeopointFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	lat?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	lng?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	alt?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>
};
	["SanityImageDimensionsFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	height?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	width?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	aspectRatio?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>
};
	["SanityImagePaletteFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	darkMuted?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	lightVibrant?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	darkVibrant?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	vibrant?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	dominant?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	lightMuted?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>,
	muted?: ValueTypes["SanityImagePaletteSwatchFilter"] | undefined | null | Variable<any, string>
};
	["SanityImagePaletteSwatchFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	background?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	foreground?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	population?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["BooleanFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: boolean | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: boolean | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["SanityAssetSourceDataFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	id?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["SanityImageAssetSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	originalFilename?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	altText?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	sha1hash?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	extension?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	mimeType?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	size?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	assetId?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	uploadId?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	path?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	metadata?: ValueTypes["SanityImageMetadataSorting"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["SanityAssetSourceDataSorting"] | undefined | null | Variable<any, string>
};
	["SortOrder"]:SortOrder;
	["SanityImageMetadataSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	location?: ValueTypes["GeopointSorting"] | undefined | null | Variable<any, string>,
	dimensions?: ValueTypes["SanityImageDimensionsSorting"] | undefined | null | Variable<any, string>,
	palette?: ValueTypes["SanityImagePaletteSorting"] | undefined | null | Variable<any, string>,
	lqip?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	blurHash?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	hasAlpha?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	isOpaque?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["GeopointSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	lat?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	lng?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	alt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityImageDimensionsSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	height?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	width?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	aspectRatio?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityImagePaletteSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	darkMuted?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	lightVibrant?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	darkVibrant?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	vibrant?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	dominant?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	lightMuted?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>,
	muted?: ValueTypes["SanityImagePaletteSwatchSorting"] | undefined | null | Variable<any, string>
};
	["SanityImagePaletteSwatchSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	background?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	foreground?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	population?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityAssetSourceDataSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityFileAssetFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	originalFilename?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	altText?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	sha1hash?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	extension?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	mimeType?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	size?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	assetId?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	uploadId?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	path?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["SanityAssetSourceDataFilter"] | undefined | null | Variable<any, string>
};
	["SanityFileAssetSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	originalFilename?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	altText?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	sha1hash?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	extension?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	mimeType?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	size?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	assetId?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	uploadId?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	path?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["SanityAssetSourceDataSorting"] | undefined | null | Variable<any, string>
};
	["EventRentalFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	purpose_for_rental?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	describe_your_event?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	company_name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	company_phone?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	referred?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	referred_by?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["ContactFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	first_name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	last_name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["EventRentalSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	purpose_for_rental?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	describe_your_event?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	company_name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	company_phone?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	referred?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	referred_by?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["PrayerRequestFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	request_email_back?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	request?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["PrayerRequestSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	request_email_back?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	request?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["GiftAssessmentFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	dominate_gifts?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	subordinate_gifts?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	ministries_involved_in?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	change_in_ministry?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	lay_or_clergy?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["GiftAssessmentSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	dominate_gifts?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	subordinate_gifts?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	ministries_involved_in?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	change_in_ministry?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	lay_or_clergy?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["VisitorFeedbackFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	feedback?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["VisitorFeedbackSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	feedback?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["MinistryConnectionFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>
};
	["MinistryConnectionSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["AccessibilityRequestFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	page_url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	assistance_requested?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	status?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["AccessibilityRequestSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	page_url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	assistance_requested?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	status?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["NextGenGuardianInquiryFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	questions?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["NextGenGuardianInquirySorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	questions?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["WeExperienceRegistrationFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	childcare_needed?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	additional_notes?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	event_name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	event_date?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	event_id?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["WeExperienceRegistrationSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	childcare_needed?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	additional_notes?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	event_name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	event_date?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	event_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["ContactSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	first_name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	last_name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["EventFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	start_date_time?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	end_date_time?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentFilter"] | undefined | null | Variable<any, string>,
	location?: ValueTypes["LocationFilter"] | undefined | null | Variable<any, string>,
	ministry?: ValueTypes["MinistryFilter"] | undefined | null | Variable<any, string>,
	organization?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	registration_enabled?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>,
	registration_deadline?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	cost?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	link?: ValueTypes["LinkFilter"] | undefined | null | Variable<any, string>,
	signup_instructions?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	additional_notes?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>
};
	["LocalizedStringFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	en?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	es?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["LocalizedTextFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	en?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	es?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["ImageContentFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	src?: ValueTypes["ImageFilter"] | undefined | null | Variable<any, string>,
	alt?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>
};
	["ImageFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	asset?: ValueTypes["SanityImageAssetFilter"] | undefined | null | Variable<any, string>,
	media?: ValueTypes["GlobalDocumentReferenceFilter"] | undefined | null | Variable<any, string>,
	hotspot?: ValueTypes["SanityImageHotspotFilter"] | undefined | null | Variable<any, string>,
	crop?: ValueTypes["SanityImageCropFilter"] | undefined | null | Variable<any, string>
};
	["GlobalDocumentReferenceFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_ref?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_weak?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>
};
	["SanityImageHotspotFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	x?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	y?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	height?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	width?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>
};
	["SanityImageCropFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	top?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	bottom?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	left?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>,
	right?: ValueTypes["FloatFilter"] | undefined | null | Variable<any, string>
};
	["LocationFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	address?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	city?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	state?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	zip?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	sublocation?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["MinistryFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	slug?: ValueTypes["SlugFilter"] | undefined | null | Variable<any, string>,
	scripture?: ValueTypes["ScriptureFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedPortableTextFilter"] | undefined | null | Variable<any, string>,
	coach?: ValueTypes["LeaderFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentFilter"] | undefined | null | Variable<any, string>
};
	["SlugFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	current?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["ScriptureFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	passage?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	verse?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>
};
	["LocalizedPortableTextFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["LeaderFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	position?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	category?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageFilter"] | undefined | null | Variable<any, string>,
	video?: ValueTypes["FileFilter"] | undefined | null | Variable<any, string>
};
	["FileFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	asset?: ValueTypes["SanityFileAssetFilter"] | undefined | null | Variable<any, string>,
	media?: ValueTypes["GlobalDocumentReferenceFilter"] | undefined | null | Variable<any, string>
};
	["LinkFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	page?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	new_tab?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>
};
	["EventSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	start_date_time?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	end_date_time?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentSorting"] | undefined | null | Variable<any, string>,
	location?: ValueTypes["LocationSorting"] | undefined | null | Variable<any, string>,
	organization?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	registration_enabled?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	registration_deadline?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	cost?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	link?: ValueTypes["LinkSorting"] | undefined | null | Variable<any, string>,
	signup_instructions?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	additional_notes?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>
};
	["LocalizedStringSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	en?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	es?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["LocalizedTextSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	en?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	es?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["ImageContentSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	src?: ValueTypes["ImageSorting"] | undefined | null | Variable<any, string>,
	alt?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>
};
	["ImageSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	media?: ValueTypes["GlobalDocumentReferenceSorting"] | undefined | null | Variable<any, string>,
	hotspot?: ValueTypes["SanityImageHotspotSorting"] | undefined | null | Variable<any, string>,
	crop?: ValueTypes["SanityImageCropSorting"] | undefined | null | Variable<any, string>
};
	["GlobalDocumentReferenceSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_ref?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_weak?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityImageHotspotSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	x?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	y?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	height?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	width?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SanityImageCropSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	top?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	bottom?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	left?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	right?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["LocationSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	address?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	city?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	state?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	zip?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	sublocation?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["LinkSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	label?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	page?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	new_tab?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["LeaderSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	position?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	category?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageSorting"] | undefined | null | Variable<any, string>,
	video?: ValueTypes["FileSorting"] | undefined | null | Variable<any, string>
};
	["FileSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	media?: ValueTypes["GlobalDocumentReferenceSorting"] | undefined | null | Variable<any, string>
};
	["DeepDiveFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	slug?: ValueTypes["SlugFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedPortableTextFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentFilter"] | undefined | null | Variable<any, string>,
	start_date?: ValueTypes["DateFilter"] | undefined | null | Variable<any, string>,
	end_date?: ValueTypes["DateFilter"] | undefined | null | Variable<any, string>,
	accepting_new_students?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>
};
	["DateFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than the given input. */
	gt?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than the given input. */
	lt?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ValueTypes["Date"] | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["DeepDiveSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	slug?: ValueTypes["SlugSorting"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedPortableTextSorting"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentSorting"] | undefined | null | Variable<any, string>,
	start_date?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	end_date?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	accepting_new_students?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["SlugSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	current?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	source?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["LocalizedPortableTextSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["MinistrySorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	name?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	slug?: ValueTypes["SlugSorting"] | undefined | null | Variable<any, string>,
	scripture?: ValueTypes["ScriptureSorting"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedPortableTextSorting"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentSorting"] | undefined | null | Variable<any, string>
};
	["ScriptureSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	passage?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	verse?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>
};
	["PromoBannerFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	header?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	link?: ValueTypes["LinkFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentFilter"] | undefined | null | Variable<any, string>,
	video?: ValueTypes["FileFilter"] | undefined | null | Variable<any, string>
};
	["PromoBannerSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	header?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	link?: ValueTypes["LinkSorting"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageContentSorting"] | undefined | null | Variable<any, string>,
	video?: ValueTypes["FileSorting"] | undefined | null | Variable<any, string>
};
	["TestimonialFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	contact?: ValueTypes["ContactFilter"] | undefined | null | Variable<any, string>,
	position?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	main_point?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	statement?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageFilter"] | undefined | null | Variable<any, string>
};
	["TestimonialSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	position?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	main_point?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	statement?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	image?: ValueTypes["ImageSorting"] | undefined | null | Variable<any, string>
};
	["ResourceFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["LocalizedStringFilter"] | undefined | null | Variable<any, string>,
	type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextFilter"] | undefined | null | Variable<any, string>,
	category?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	file?: ValueTypes["FileFilter"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	address?: ValueTypes["LocationFilter"] | undefined | null | Variable<any, string>,
	is_active?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>
};
	["ResourceSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	title?: ValueTypes["LocalizedStringSorting"] | undefined | null | Variable<any, string>,
	type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	description?: ValueTypes["LocalizedTextSorting"] | undefined | null | Variable<any, string>,
	category?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	file?: ValueTypes["FileSorting"] | undefined | null | Variable<any, string>,
	url?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	email?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	phone?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	address?: ValueTypes["LocationSorting"] | undefined | null | Variable<any, string>,
	is_active?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["DocumentFilter"]: {
	/** Apply filters on document level */
	_?: ValueTypes["Sanity_DocumentFilter"] | undefined | null | Variable<any, string>,
	_id?: ValueTypes["IDFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["DatetimeFilter"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["DocumentSorting"]: {
	_id?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_createdAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_updatedAt?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_rev?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["Block"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	children?:ValueTypes["Span"],
	style?:boolean | `@${string}`,
	listItem?:boolean | `@${string}`,
	level?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Block']?: Omit<ValueTypes["Block"], "...on Block">
}>;
	["Span"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	marks?:boolean | `@${string}`,
	text?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on Span']?: Omit<ValueTypes["Span"], "...on Span">
}>;
	["CrossDatasetReference"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	_ref?:boolean | `@${string}`,
	_weak?:boolean | `@${string}`,
	_dataset?:boolean | `@${string}`,
	_projectId?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`,
	['...on CrossDatasetReference']?: Omit<ValueTypes["CrossDatasetReference"], "...on CrossDatasetReference">
}>;
	["IntFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null | Variable<any, string>,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null | Variable<any, string>
};
	["CrossDatasetReferenceFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_ref?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_weak?: ValueTypes["BooleanFilter"] | undefined | null | Variable<any, string>,
	_dataset?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_projectId?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["MeetingDetailsFilter"]: {
	_key?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	day?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	time?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>,
	attendance_type?: ValueTypes["StringFilter"] | undefined | null | Variable<any, string>
};
	["CrossDatasetReferenceSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_ref?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_weak?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_dataset?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_projectId?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["MeetingDetailsSorting"]: {
	_key?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	day?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	time?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>,
	attendance_type?: ValueTypes["SortOrder"] | undefined | null | Variable<any, string>
};
	["ID"]:unknown
  }

export type ResolverInputTypes = {
    ["schema"]: AliasType<{
	query?:ResolverInputTypes["RootQuery"],
		__typename?: boolean | `@${string}`
}>;
	["RootQuery"]: AliasType<{
SanityImageAsset?: [{	/** SanityImageAsset document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["SanityImageAsset"]],
SanityFileAsset?: [{	/** SanityFileAsset document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["SanityFileAsset"]],
EventRental?: [{	/** EventRental document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["EventRental"]],
PrayerRequest?: [{	/** PrayerRequest document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["PrayerRequest"]],
GiftAssessment?: [{	/** GiftAssessment document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["GiftAssessment"]],
VisitorFeedback?: [{	/** VisitorFeedback document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["VisitorFeedback"]],
MinistryConnection?: [{	/** MinistryConnection document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["MinistryConnection"]],
AccessibilityRequest?: [{	/** AccessibilityRequest document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["AccessibilityRequest"]],
NextGenGuardianInquiry?: [{	/** NextGenGuardianInquiry document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["NextGenGuardianInquiry"]],
WeExperienceRegistration?: [{	/** WeExperienceRegistration document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["WeExperienceRegistration"]],
Contact?: [{	/** Contact document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Contact"]],
Event?: [{	/** Event document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Event"]],
Leader?: [{	/** Leader document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Leader"]],
DeepDive?: [{	/** DeepDive document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["DeepDive"]],
Ministry?: [{	/** Ministry document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Ministry"]],
PromoBanner?: [{	/** PromoBanner document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["PromoBanner"]],
Testimonial?: [{	/** Testimonial document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Testimonial"]],
Resource?: [{	/** Resource document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Resource"]],
Document?: [{	/** Document document ID */
	id: ResolverInputTypes["ID"]},ResolverInputTypes["Document"]],
allSanityImageAsset?: [{	where?: ResolverInputTypes["SanityImageAssetFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["SanityImageAssetSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["SanityImageAsset"]],
allSanityFileAsset?: [{	where?: ResolverInputTypes["SanityFileAssetFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["SanityFileAssetSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["SanityFileAsset"]],
allEventRental?: [{	where?: ResolverInputTypes["EventRentalFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["EventRentalSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["EventRental"]],
allPrayerRequest?: [{	where?: ResolverInputTypes["PrayerRequestFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["PrayerRequestSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["PrayerRequest"]],
allGiftAssessment?: [{	where?: ResolverInputTypes["GiftAssessmentFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["GiftAssessmentSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["GiftAssessment"]],
allVisitorFeedback?: [{	where?: ResolverInputTypes["VisitorFeedbackFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["VisitorFeedbackSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["VisitorFeedback"]],
allMinistryConnection?: [{	where?: ResolverInputTypes["MinistryConnectionFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["MinistryConnectionSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["MinistryConnection"]],
allAccessibilityRequest?: [{	where?: ResolverInputTypes["AccessibilityRequestFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["AccessibilityRequestSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["AccessibilityRequest"]],
allNextGenGuardianInquiry?: [{	where?: ResolverInputTypes["NextGenGuardianInquiryFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["NextGenGuardianInquirySorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["NextGenGuardianInquiry"]],
allWeExperienceRegistration?: [{	where?: ResolverInputTypes["WeExperienceRegistrationFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["WeExperienceRegistrationSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["WeExperienceRegistration"]],
allContact?: [{	where?: ResolverInputTypes["ContactFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["ContactSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Contact"]],
allEvent?: [{	where?: ResolverInputTypes["EventFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["EventSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Event"]],
allLeader?: [{	where?: ResolverInputTypes["LeaderFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["LeaderSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Leader"]],
allDeepDive?: [{	where?: ResolverInputTypes["DeepDiveFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["DeepDiveSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["DeepDive"]],
allMinistry?: [{	where?: ResolverInputTypes["MinistryFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["MinistrySorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Ministry"]],
allPromoBanner?: [{	where?: ResolverInputTypes["PromoBannerFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["PromoBannerSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["PromoBanner"]],
allTestimonial?: [{	where?: ResolverInputTypes["TestimonialFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["TestimonialSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Testimonial"]],
allResource?: [{	where?: ResolverInputTypes["ResourceFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["ResourceSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Resource"]],
allDocument?: [{	where?: ResolverInputTypes["DocumentFilter"] | undefined | null,	sort?: Array<ResolverInputTypes["DocumentSorting"]> | undefined | null,	/** Max documents to return */
	limit?: number | undefined | null,	/** Offset at which to start returning documents from */
	offset?: number | undefined | null},ResolverInputTypes["Document"]],
		__typename?: boolean | `@${string}`
}>;
	["SanityImageAsset"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	originalFilename?:boolean | `@${string}`,
	label?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	altText?:boolean | `@${string}`,
	sha1hash?:boolean | `@${string}`,
	extension?:boolean | `@${string}`,
	mimeType?:boolean | `@${string}`,
	size?:boolean | `@${string}`,
	assetId?:boolean | `@${string}`,
	uploadId?:boolean | `@${string}`,
	path?:boolean | `@${string}`,
	url?:boolean | `@${string}`,
	metadata?:ResolverInputTypes["SanityImageMetadata"],
	source?:ResolverInputTypes["SanityAssetSourceData"],
		__typename?: boolean | `@${string}`
}>;
	/** A Sanity document */
["Document"]:AliasType<{
		/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`;
		['...on SanityImageAsset']?: Omit<ResolverInputTypes["SanityImageAsset"],keyof ResolverInputTypes["Document"]>;
		['...on SanityFileAsset']?: Omit<ResolverInputTypes["SanityFileAsset"],keyof ResolverInputTypes["Document"]>;
		['...on EventRental']?: Omit<ResolverInputTypes["EventRental"],keyof ResolverInputTypes["Document"]>;
		['...on Contact']?: Omit<ResolverInputTypes["Contact"],keyof ResolverInputTypes["Document"]>;
		['...on PrayerRequest']?: Omit<ResolverInputTypes["PrayerRequest"],keyof ResolverInputTypes["Document"]>;
		['...on GiftAssessment']?: Omit<ResolverInputTypes["GiftAssessment"],keyof ResolverInputTypes["Document"]>;
		['...on VisitorFeedback']?: Omit<ResolverInputTypes["VisitorFeedback"],keyof ResolverInputTypes["Document"]>;
		['...on MinistryConnection']?: Omit<ResolverInputTypes["MinistryConnection"],keyof ResolverInputTypes["Document"]>;
		['...on AccessibilityRequest']?: Omit<ResolverInputTypes["AccessibilityRequest"],keyof ResolverInputTypes["Document"]>;
		['...on NextGenGuardianInquiry']?: Omit<ResolverInputTypes["NextGenGuardianInquiry"],keyof ResolverInputTypes["Document"]>;
		['...on WeExperienceRegistration']?: Omit<ResolverInputTypes["WeExperienceRegistration"],keyof ResolverInputTypes["Document"]>;
		['...on Event']?: Omit<ResolverInputTypes["Event"],keyof ResolverInputTypes["Document"]>;
		['...on Ministry']?: Omit<ResolverInputTypes["Ministry"],keyof ResolverInputTypes["Document"]>;
		['...on Leader']?: Omit<ResolverInputTypes["Leader"],keyof ResolverInputTypes["Document"]>;
		['...on Resource']?: Omit<ResolverInputTypes["Resource"],keyof ResolverInputTypes["Document"]>;
		['...on DeepDive']?: Omit<ResolverInputTypes["DeepDive"],keyof ResolverInputTypes["Document"]>;
		['...on PromoBanner']?: Omit<ResolverInputTypes["PromoBanner"],keyof ResolverInputTypes["Document"]>;
		['...on Testimonial']?: Omit<ResolverInputTypes["Testimonial"],keyof ResolverInputTypes["Document"]>;
		__typename?: boolean | `@${string}`
}>;
	/** A date-time string at UTC, such as 2007-12-03T10:15:30Z, compliant with the `date-time` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["DateTime"]:unknown;
	["SanityImageMetadata"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	location?:ResolverInputTypes["Geopoint"],
	dimensions?:ResolverInputTypes["SanityImageDimensions"],
	palette?:ResolverInputTypes["SanityImagePalette"],
	lqip?:boolean | `@${string}`,
	blurHash?:boolean | `@${string}`,
	hasAlpha?:boolean | `@${string}`,
	isOpaque?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Geopoint"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	lat?:boolean | `@${string}`,
	lng?:boolean | `@${string}`,
	alt?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityImageDimensions"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	height?:boolean | `@${string}`,
	width?:boolean | `@${string}`,
	aspectRatio?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityImagePalette"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	darkMuted?:ResolverInputTypes["SanityImagePaletteSwatch"],
	lightVibrant?:ResolverInputTypes["SanityImagePaletteSwatch"],
	darkVibrant?:ResolverInputTypes["SanityImagePaletteSwatch"],
	vibrant?:ResolverInputTypes["SanityImagePaletteSwatch"],
	dominant?:ResolverInputTypes["SanityImagePaletteSwatch"],
	lightMuted?:ResolverInputTypes["SanityImagePaletteSwatch"],
	muted?:ResolverInputTypes["SanityImagePaletteSwatch"],
		__typename?: boolean | `@${string}`
}>;
	["SanityImagePaletteSwatch"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	background?:boolean | `@${string}`,
	foreground?:boolean | `@${string}`,
	population?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityAssetSourceData"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	/** A canonical name for the source this asset is originating from */
	name?:boolean | `@${string}`,
	/** The unique ID for the asset within the originating source so you can programatically find back to it */
	id?:boolean | `@${string}`,
	/** A URL to find more information about this asset in the originating source */
	url?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityFileAsset"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	originalFilename?:boolean | `@${string}`,
	label?:boolean | `@${string}`,
	title?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	altText?:boolean | `@${string}`,
	sha1hash?:boolean | `@${string}`,
	extension?:boolean | `@${string}`,
	mimeType?:boolean | `@${string}`,
	size?:boolean | `@${string}`,
	assetId?:boolean | `@${string}`,
	uploadId?:boolean | `@${string}`,
	path?:boolean | `@${string}`,
	url?:boolean | `@${string}`,
	source?:ResolverInputTypes["SanityAssetSourceData"],
		__typename?: boolean | `@${string}`
}>;
	["EventRental"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	purpose_for_rental?:boolean | `@${string}`,
	describe_your_event?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	company_name?:boolean | `@${string}`,
	company_phone?:boolean | `@${string}`,
	referred?:boolean | `@${string}`,
	referred_by?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Contact"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	first_name?:boolean | `@${string}`,
	last_name?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["PrayerRequest"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	request_email_back?:boolean | `@${string}`,
	request?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["GiftAssessment"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	dominate_gifts?:boolean | `@${string}`,
	subordinate_gifts?:boolean | `@${string}`,
	ministries_involved_in?:boolean | `@${string}`,
	change_in_ministry?:boolean | `@${string}`,
	lay_or_clergy?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["VisitorFeedback"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	feedback?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["MinistryConnection"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	ministry_interests?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["AccessibilityRequest"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	page_url?:boolean | `@${string}`,
	description?:boolean | `@${string}`,
	assistance_requested?:boolean | `@${string}`,
	status?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["NextGenGuardianInquiry"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	questions?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["WeExperienceRegistration"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	participants?:ResolverInputTypes["Contact"],
	childcare_needed?:boolean | `@${string}`,
	attending_children?:boolean | `@${string}`,
	additional_notes?:boolean | `@${string}`,
	event_name?:boolean | `@${string}`,
	event_date?:boolean | `@${string}`,
	event_id?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Event"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ResolverInputTypes["LocalizedString"],
	description?:ResolverInputTypes["LocalizedText"],
	start_date_time?:boolean | `@${string}`,
	end_date_time?:boolean | `@${string}`,
	categories?:boolean | `@${string}`,
	image?:ResolverInputTypes["ImageContent"],
	location?:ResolverInputTypes["Location"],
	ministry?:ResolverInputTypes["Ministry"],
	organization?:boolean | `@${string}`,
	registration_enabled?:boolean | `@${string}`,
	registration_deadline?:boolean | `@${string}`,
	cost?:ResolverInputTypes["LocalizedString"],
	link?:ResolverInputTypes["Link"],
	signup_instructions?:ResolverInputTypes["LocalizedText"],
	help_needed?:ResolverInputTypes["LocalizedString"],
	additional_notes?:ResolverInputTypes["LocalizedText"],
		__typename?: boolean | `@${string}`
}>;
	["LocalizedString"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	en?:boolean | `@${string}`,
	es?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["LocalizedText"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	en?:boolean | `@${string}`,
	es?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["ImageContent"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	src?:ResolverInputTypes["Image"],
	alt?:ResolverInputTypes["LocalizedString"],
		__typename?: boolean | `@${string}`
}>;
	["Image"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	asset?:ResolverInputTypes["SanityImageAsset"],
	media?:ResolverInputTypes["GlobalDocumentReference"],
	hotspot?:ResolverInputTypes["SanityImageHotspot"],
	crop?:ResolverInputTypes["SanityImageCrop"],
		__typename?: boolean | `@${string}`
}>;
	["GlobalDocumentReference"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	_ref?:boolean | `@${string}`,
	_weak?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityImageHotspot"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	x?:boolean | `@${string}`,
	y?:boolean | `@${string}`,
	height?:boolean | `@${string}`,
	width?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["SanityImageCrop"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	top?:boolean | `@${string}`,
	bottom?:boolean | `@${string}`,
	left?:boolean | `@${string}`,
	right?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Location"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	name?:boolean | `@${string}`,
	address?:boolean | `@${string}`,
	city?:boolean | `@${string}`,
	state?:boolean | `@${string}`,
	zip?:boolean | `@${string}`,
	/** e.g., "Room 204", "Fellowship Hall", "Building B, 2nd floor" */
	sublocation?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Ministry"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ResolverInputTypes["LocalizedString"],
	slug?:ResolverInputTypes["Slug"],
	scripture?:ResolverInputTypes["Scripture"],
	description?:ResolverInputTypes["LocalizedPortableText"],
	coordinators?:ResolverInputTypes["Leader"],
	coach?:ResolverInputTypes["Leader"],
	image?:ResolverInputTypes["ImageContent"],
	resources?:ResolverInputTypes["Resource"],
		__typename?: boolean | `@${string}`
}>;
	["Slug"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	current?:boolean | `@${string}`,
	source?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Scripture"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	passage?:ResolverInputTypes["LocalizedText"],
	verse?:ResolverInputTypes["LocalizedString"],
		__typename?: boolean | `@${string}`
}>;
	["LocalizedPortableText"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	enRaw?:boolean | `@${string}`,
	esRaw?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	/** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
["JSON"]:unknown;
	["Leader"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	position?:ResolverInputTypes["LocalizedString"],
	category?:boolean | `@${string}`,
	description?:ResolverInputTypes["LocalizedText"],
	image?:ResolverInputTypes["Image"],
	video?:ResolverInputTypes["File"],
		__typename?: boolean | `@${string}`
}>;
	["File"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	asset?:ResolverInputTypes["SanityFileAsset"],
	media?:ResolverInputTypes["GlobalDocumentReference"],
		__typename?: boolean | `@${string}`
}>;
	["Resource"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	title?:ResolverInputTypes["LocalizedString"],
	type?:boolean | `@${string}`,
	description?:ResolverInputTypes["LocalizedText"],
	category?:boolean | `@${string}`,
	file?:ResolverInputTypes["File"],
	url?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	address?:ResolverInputTypes["Location"],
	/** Toggle to hide the resource from the website without deleting it. */
	is_active?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Link"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	label?:ResolverInputTypes["LocalizedString"],
	type?:boolean | `@${string}`,
	page?:boolean | `@${string}`,
	/** Example: https://example.com */
	url?:boolean | `@${string}`,
	email?:boolean | `@${string}`,
	phone?:boolean | `@${string}`,
	new_tab?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["DeepDive"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	name?:ResolverInputTypes["LocalizedString"],
	slug?:ResolverInputTypes["Slug"],
	description?:ResolverInputTypes["LocalizedPortableText"],
	instructors?:ResolverInputTypes["Leader"],
	image?:ResolverInputTypes["ImageContent"],
	start_date?:boolean | `@${string}`,
	end_date?:boolean | `@${string}`,
	required_materials?:ResolverInputTypes["LocalizedString"],
	meeting_details?:ResolverInputTypes["MeetingDetails"],
	/** Is this course actively accepting new Students? */
	accepting_new_students?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	/** A date string, such as 2007-12-03, compliant with the `full-date` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["Date"]:unknown;
	["MeetingDetails"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	day?:boolean | `@${string}`,
	/** Example: 7:00 PM */
	time?:boolean | `@${string}`,
	attendance_type?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["PromoBanner"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	header?:ResolverInputTypes["LocalizedString"],
	title?:ResolverInputTypes["LocalizedString"],
	description?:ResolverInputTypes["LocalizedText"],
	link?:ResolverInputTypes["Link"],
	image?:ResolverInputTypes["ImageContent"],
	video?:ResolverInputTypes["File"],
		__typename?: boolean | `@${string}`
}>;
	["Testimonial"]: AliasType<{
	/** Document ID */
	_id?:boolean | `@${string}`,
	/** Document type */
	_type?:boolean | `@${string}`,
	/** Date the document was created */
	_createdAt?:boolean | `@${string}`,
	/** Date the document was last modified */
	_updatedAt?:boolean | `@${string}`,
	/** Current document revision */
	_rev?:boolean | `@${string}`,
	_key?:boolean | `@${string}`,
	contact?:ResolverInputTypes["Contact"],
	/** Select a position this person belongs to. */
	position?:boolean | `@${string}`,
	main_point?:ResolverInputTypes["LocalizedText"],
	statement?:ResolverInputTypes["LocalizedText"],
	image?:ResolverInputTypes["Image"],
		__typename?: boolean | `@${string}`
}>;
	["SanityImageAssetFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	originalFilename?: ResolverInputTypes["StringFilter"] | undefined | null,
	label?: ResolverInputTypes["StringFilter"] | undefined | null,
	title?: ResolverInputTypes["StringFilter"] | undefined | null,
	description?: ResolverInputTypes["StringFilter"] | undefined | null,
	altText?: ResolverInputTypes["StringFilter"] | undefined | null,
	sha1hash?: ResolverInputTypes["StringFilter"] | undefined | null,
	extension?: ResolverInputTypes["StringFilter"] | undefined | null,
	mimeType?: ResolverInputTypes["StringFilter"] | undefined | null,
	size?: ResolverInputTypes["FloatFilter"] | undefined | null,
	assetId?: ResolverInputTypes["StringFilter"] | undefined | null,
	uploadId?: ResolverInputTypes["StringFilter"] | undefined | null,
	path?: ResolverInputTypes["StringFilter"] | undefined | null,
	url?: ResolverInputTypes["StringFilter"] | undefined | null,
	metadata?: ResolverInputTypes["SanityImageMetadataFilter"] | undefined | null,
	source?: ResolverInputTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["Sanity_DocumentFilter"]: {
	/** All documents referencing the given document ID. */
	references?: ResolverInputTypes["ID"] | undefined | null,
	/** All documents that are drafts. */
	is_draft?: boolean | undefined | null
};
	["IDFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ResolverInputTypes["ID"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ResolverInputTypes["ID"] | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: ResolverInputTypes["ID"] | undefined | null,
	in?: Array<ResolverInputTypes["ID"]> | undefined | null,
	nin?: Array<ResolverInputTypes["ID"]> | undefined | null
};
	["StringFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: string | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: string | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: string | undefined | null,
	in?: Array<string> | undefined | null,
	nin?: Array<string> | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DatetimeFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ResolverInputTypes["DateTime"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["FloatFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityImageMetadataFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	location?: ResolverInputTypes["GeopointFilter"] | undefined | null,
	dimensions?: ResolverInputTypes["SanityImageDimensionsFilter"] | undefined | null,
	palette?: ResolverInputTypes["SanityImagePaletteFilter"] | undefined | null,
	lqip?: ResolverInputTypes["StringFilter"] | undefined | null,
	blurHash?: ResolverInputTypes["StringFilter"] | undefined | null,
	hasAlpha?: ResolverInputTypes["BooleanFilter"] | undefined | null,
	isOpaque?: ResolverInputTypes["BooleanFilter"] | undefined | null
};
	["GeopointFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	lat?: ResolverInputTypes["FloatFilter"] | undefined | null,
	lng?: ResolverInputTypes["FloatFilter"] | undefined | null,
	alt?: ResolverInputTypes["FloatFilter"] | undefined | null
};
	["SanityImageDimensionsFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	height?: ResolverInputTypes["FloatFilter"] | undefined | null,
	width?: ResolverInputTypes["FloatFilter"] | undefined | null,
	aspectRatio?: ResolverInputTypes["FloatFilter"] | undefined | null
};
	["SanityImagePaletteFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	darkMuted?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightVibrant?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	darkVibrant?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	vibrant?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	dominant?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightMuted?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	muted?: ResolverInputTypes["SanityImagePaletteSwatchFilter"] | undefined | null
};
	["SanityImagePaletteSwatchFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	background?: ResolverInputTypes["StringFilter"] | undefined | null,
	foreground?: ResolverInputTypes["StringFilter"] | undefined | null,
	population?: ResolverInputTypes["FloatFilter"] | undefined | null,
	title?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["BooleanFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: boolean | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: boolean | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityAssetSourceDataFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	name?: ResolverInputTypes["StringFilter"] | undefined | null,
	id?: ResolverInputTypes["StringFilter"] | undefined | null,
	url?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["SanityImageAssetSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	originalFilename?: ResolverInputTypes["SortOrder"] | undefined | null,
	label?: ResolverInputTypes["SortOrder"] | undefined | null,
	title?: ResolverInputTypes["SortOrder"] | undefined | null,
	description?: ResolverInputTypes["SortOrder"] | undefined | null,
	altText?: ResolverInputTypes["SortOrder"] | undefined | null,
	sha1hash?: ResolverInputTypes["SortOrder"] | undefined | null,
	extension?: ResolverInputTypes["SortOrder"] | undefined | null,
	mimeType?: ResolverInputTypes["SortOrder"] | undefined | null,
	size?: ResolverInputTypes["SortOrder"] | undefined | null,
	assetId?: ResolverInputTypes["SortOrder"] | undefined | null,
	uploadId?: ResolverInputTypes["SortOrder"] | undefined | null,
	path?: ResolverInputTypes["SortOrder"] | undefined | null,
	url?: ResolverInputTypes["SortOrder"] | undefined | null,
	metadata?: ResolverInputTypes["SanityImageMetadataSorting"] | undefined | null,
	source?: ResolverInputTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["SortOrder"]:SortOrder;
	["SanityImageMetadataSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	location?: ResolverInputTypes["GeopointSorting"] | undefined | null,
	dimensions?: ResolverInputTypes["SanityImageDimensionsSorting"] | undefined | null,
	palette?: ResolverInputTypes["SanityImagePaletteSorting"] | undefined | null,
	lqip?: ResolverInputTypes["SortOrder"] | undefined | null,
	blurHash?: ResolverInputTypes["SortOrder"] | undefined | null,
	hasAlpha?: ResolverInputTypes["SortOrder"] | undefined | null,
	isOpaque?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["GeopointSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	lat?: ResolverInputTypes["SortOrder"] | undefined | null,
	lng?: ResolverInputTypes["SortOrder"] | undefined | null,
	alt?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityImageDimensionsSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	height?: ResolverInputTypes["SortOrder"] | undefined | null,
	width?: ResolverInputTypes["SortOrder"] | undefined | null,
	aspectRatio?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityImagePaletteSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	darkMuted?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightVibrant?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	darkVibrant?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	vibrant?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	dominant?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightMuted?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	muted?: ResolverInputTypes["SanityImagePaletteSwatchSorting"] | undefined | null
};
	["SanityImagePaletteSwatchSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	background?: ResolverInputTypes["SortOrder"] | undefined | null,
	foreground?: ResolverInputTypes["SortOrder"] | undefined | null,
	population?: ResolverInputTypes["SortOrder"] | undefined | null,
	title?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityAssetSourceDataSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	name?: ResolverInputTypes["SortOrder"] | undefined | null,
	id?: ResolverInputTypes["SortOrder"] | undefined | null,
	url?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityFileAssetFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	originalFilename?: ResolverInputTypes["StringFilter"] | undefined | null,
	label?: ResolverInputTypes["StringFilter"] | undefined | null,
	title?: ResolverInputTypes["StringFilter"] | undefined | null,
	description?: ResolverInputTypes["StringFilter"] | undefined | null,
	altText?: ResolverInputTypes["StringFilter"] | undefined | null,
	sha1hash?: ResolverInputTypes["StringFilter"] | undefined | null,
	extension?: ResolverInputTypes["StringFilter"] | undefined | null,
	mimeType?: ResolverInputTypes["StringFilter"] | undefined | null,
	size?: ResolverInputTypes["FloatFilter"] | undefined | null,
	assetId?: ResolverInputTypes["StringFilter"] | undefined | null,
	uploadId?: ResolverInputTypes["StringFilter"] | undefined | null,
	path?: ResolverInputTypes["StringFilter"] | undefined | null,
	url?: ResolverInputTypes["StringFilter"] | undefined | null,
	source?: ResolverInputTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["SanityFileAssetSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	originalFilename?: ResolverInputTypes["SortOrder"] | undefined | null,
	label?: ResolverInputTypes["SortOrder"] | undefined | null,
	title?: ResolverInputTypes["SortOrder"] | undefined | null,
	description?: ResolverInputTypes["SortOrder"] | undefined | null,
	altText?: ResolverInputTypes["SortOrder"] | undefined | null,
	sha1hash?: ResolverInputTypes["SortOrder"] | undefined | null,
	extension?: ResolverInputTypes["SortOrder"] | undefined | null,
	mimeType?: ResolverInputTypes["SortOrder"] | undefined | null,
	size?: ResolverInputTypes["SortOrder"] | undefined | null,
	assetId?: ResolverInputTypes["SortOrder"] | undefined | null,
	uploadId?: ResolverInputTypes["SortOrder"] | undefined | null,
	path?: ResolverInputTypes["SortOrder"] | undefined | null,
	url?: ResolverInputTypes["SortOrder"] | undefined | null,
	source?: ResolverInputTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["EventRentalFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	purpose_for_rental?: ResolverInputTypes["StringFilter"] | undefined | null,
	describe_your_event?: ResolverInputTypes["StringFilter"] | undefined | null,
	phone?: ResolverInputTypes["StringFilter"] | undefined | null,
	email?: ResolverInputTypes["StringFilter"] | undefined | null,
	company_name?: ResolverInputTypes["StringFilter"] | undefined | null,
	company_phone?: ResolverInputTypes["StringFilter"] | undefined | null,
	referred?: ResolverInputTypes["StringFilter"] | undefined | null,
	referred_by?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["ContactFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	first_name?: ResolverInputTypes["StringFilter"] | undefined | null,
	last_name?: ResolverInputTypes["StringFilter"] | undefined | null,
	phone?: ResolverInputTypes["StringFilter"] | undefined | null,
	email?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["EventRentalSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	purpose_for_rental?: ResolverInputTypes["SortOrder"] | undefined | null,
	describe_your_event?: ResolverInputTypes["SortOrder"] | undefined | null,
	phone?: ResolverInputTypes["SortOrder"] | undefined | null,
	email?: ResolverInputTypes["SortOrder"] | undefined | null,
	company_name?: ResolverInputTypes["SortOrder"] | undefined | null,
	company_phone?: ResolverInputTypes["SortOrder"] | undefined | null,
	referred?: ResolverInputTypes["SortOrder"] | undefined | null,
	referred_by?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["PrayerRequestFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	request_email_back?: ResolverInputTypes["StringFilter"] | undefined | null,
	request?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["PrayerRequestSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	request_email_back?: ResolverInputTypes["SortOrder"] | undefined | null,
	request?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["GiftAssessmentFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	dominate_gifts?: ResolverInputTypes["StringFilter"] | undefined | null,
	subordinate_gifts?: ResolverInputTypes["StringFilter"] | undefined | null,
	ministries_involved_in?: ResolverInputTypes["StringFilter"] | undefined | null,
	change_in_ministry?: ResolverInputTypes["StringFilter"] | undefined | null,
	lay_or_clergy?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["GiftAssessmentSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	dominate_gifts?: ResolverInputTypes["SortOrder"] | undefined | null,
	subordinate_gifts?: ResolverInputTypes["SortOrder"] | undefined | null,
	ministries_involved_in?: ResolverInputTypes["SortOrder"] | undefined | null,
	change_in_ministry?: ResolverInputTypes["SortOrder"] | undefined | null,
	lay_or_clergy?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["VisitorFeedbackFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	feedback?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["VisitorFeedbackSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	feedback?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["MinistryConnectionFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null
};
	["MinistryConnectionSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["AccessibilityRequestFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	page_url?: ResolverInputTypes["StringFilter"] | undefined | null,
	description?: ResolverInputTypes["StringFilter"] | undefined | null,
	assistance_requested?: ResolverInputTypes["StringFilter"] | undefined | null,
	status?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["AccessibilityRequestSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	page_url?: ResolverInputTypes["SortOrder"] | undefined | null,
	description?: ResolverInputTypes["SortOrder"] | undefined | null,
	assistance_requested?: ResolverInputTypes["SortOrder"] | undefined | null,
	status?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["NextGenGuardianInquiryFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	questions?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["NextGenGuardianInquirySorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	questions?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["WeExperienceRegistrationFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	childcare_needed?: ResolverInputTypes["StringFilter"] | undefined | null,
	additional_notes?: ResolverInputTypes["StringFilter"] | undefined | null,
	event_name?: ResolverInputTypes["StringFilter"] | undefined | null,
	event_date?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	event_id?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["WeExperienceRegistrationSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	childcare_needed?: ResolverInputTypes["SortOrder"] | undefined | null,
	additional_notes?: ResolverInputTypes["SortOrder"] | undefined | null,
	event_name?: ResolverInputTypes["SortOrder"] | undefined | null,
	event_date?: ResolverInputTypes["SortOrder"] | undefined | null,
	event_id?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["ContactSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	first_name?: ResolverInputTypes["SortOrder"] | undefined | null,
	last_name?: ResolverInputTypes["SortOrder"] | undefined | null,
	phone?: ResolverInputTypes["SortOrder"] | undefined | null,
	email?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["EventFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	start_date_time?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	end_date_time?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageContentFilter"] | undefined | null,
	location?: ResolverInputTypes["LocationFilter"] | undefined | null,
	ministry?: ResolverInputTypes["MinistryFilter"] | undefined | null,
	organization?: ResolverInputTypes["StringFilter"] | undefined | null,
	registration_enabled?: ResolverInputTypes["BooleanFilter"] | undefined | null,
	registration_deadline?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	cost?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	link?: ResolverInputTypes["LinkFilter"] | undefined | null,
	signup_instructions?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	additional_notes?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null
};
	["LocalizedStringFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	en?: ResolverInputTypes["StringFilter"] | undefined | null,
	es?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["LocalizedTextFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	en?: ResolverInputTypes["StringFilter"] | undefined | null,
	es?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["ImageContentFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	src?: ResolverInputTypes["ImageFilter"] | undefined | null,
	alt?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null
};
	["ImageFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	asset?: ResolverInputTypes["SanityImageAssetFilter"] | undefined | null,
	media?: ResolverInputTypes["GlobalDocumentReferenceFilter"] | undefined | null,
	hotspot?: ResolverInputTypes["SanityImageHotspotFilter"] | undefined | null,
	crop?: ResolverInputTypes["SanityImageCropFilter"] | undefined | null
};
	["GlobalDocumentReferenceFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_ref?: ResolverInputTypes["StringFilter"] | undefined | null,
	_weak?: ResolverInputTypes["BooleanFilter"] | undefined | null
};
	["SanityImageHotspotFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	x?: ResolverInputTypes["FloatFilter"] | undefined | null,
	y?: ResolverInputTypes["FloatFilter"] | undefined | null,
	height?: ResolverInputTypes["FloatFilter"] | undefined | null,
	width?: ResolverInputTypes["FloatFilter"] | undefined | null
};
	["SanityImageCropFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	top?: ResolverInputTypes["FloatFilter"] | undefined | null,
	bottom?: ResolverInputTypes["FloatFilter"] | undefined | null,
	left?: ResolverInputTypes["FloatFilter"] | undefined | null,
	right?: ResolverInputTypes["FloatFilter"] | undefined | null
};
	["LocationFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	name?: ResolverInputTypes["StringFilter"] | undefined | null,
	address?: ResolverInputTypes["StringFilter"] | undefined | null,
	city?: ResolverInputTypes["StringFilter"] | undefined | null,
	state?: ResolverInputTypes["StringFilter"] | undefined | null,
	zip?: ResolverInputTypes["StringFilter"] | undefined | null,
	sublocation?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["MinistryFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	slug?: ResolverInputTypes["SlugFilter"] | undefined | null,
	scripture?: ResolverInputTypes["ScriptureFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedPortableTextFilter"] | undefined | null,
	coach?: ResolverInputTypes["LeaderFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageContentFilter"] | undefined | null
};
	["SlugFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	current?: ResolverInputTypes["StringFilter"] | undefined | null,
	source?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["ScriptureFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	passage?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	verse?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null
};
	["LocalizedPortableTextFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["LeaderFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	position?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	category?: ResolverInputTypes["StringFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageFilter"] | undefined | null,
	video?: ResolverInputTypes["FileFilter"] | undefined | null
};
	["FileFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	asset?: ResolverInputTypes["SanityFileAssetFilter"] | undefined | null,
	media?: ResolverInputTypes["GlobalDocumentReferenceFilter"] | undefined | null
};
	["LinkFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	label?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	type?: ResolverInputTypes["StringFilter"] | undefined | null,
	page?: ResolverInputTypes["StringFilter"] | undefined | null,
	url?: ResolverInputTypes["StringFilter"] | undefined | null,
	email?: ResolverInputTypes["StringFilter"] | undefined | null,
	phone?: ResolverInputTypes["StringFilter"] | undefined | null,
	new_tab?: ResolverInputTypes["BooleanFilter"] | undefined | null
};
	["EventSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	start_date_time?: ResolverInputTypes["SortOrder"] | undefined | null,
	end_date_time?: ResolverInputTypes["SortOrder"] | undefined | null,
	image?: ResolverInputTypes["ImageContentSorting"] | undefined | null,
	location?: ResolverInputTypes["LocationSorting"] | undefined | null,
	organization?: ResolverInputTypes["SortOrder"] | undefined | null,
	registration_enabled?: ResolverInputTypes["SortOrder"] | undefined | null,
	registration_deadline?: ResolverInputTypes["SortOrder"] | undefined | null,
	cost?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	link?: ResolverInputTypes["LinkSorting"] | undefined | null,
	signup_instructions?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	additional_notes?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null
};
	["LocalizedStringSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	en?: ResolverInputTypes["SortOrder"] | undefined | null,
	es?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["LocalizedTextSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	en?: ResolverInputTypes["SortOrder"] | undefined | null,
	es?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["ImageContentSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	src?: ResolverInputTypes["ImageSorting"] | undefined | null,
	alt?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null
};
	["ImageSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	media?: ResolverInputTypes["GlobalDocumentReferenceSorting"] | undefined | null,
	hotspot?: ResolverInputTypes["SanityImageHotspotSorting"] | undefined | null,
	crop?: ResolverInputTypes["SanityImageCropSorting"] | undefined | null
};
	["GlobalDocumentReferenceSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_ref?: ResolverInputTypes["SortOrder"] | undefined | null,
	_weak?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityImageHotspotSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	x?: ResolverInputTypes["SortOrder"] | undefined | null,
	y?: ResolverInputTypes["SortOrder"] | undefined | null,
	height?: ResolverInputTypes["SortOrder"] | undefined | null,
	width?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SanityImageCropSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	top?: ResolverInputTypes["SortOrder"] | undefined | null,
	bottom?: ResolverInputTypes["SortOrder"] | undefined | null,
	left?: ResolverInputTypes["SortOrder"] | undefined | null,
	right?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["LocationSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	name?: ResolverInputTypes["SortOrder"] | undefined | null,
	address?: ResolverInputTypes["SortOrder"] | undefined | null,
	city?: ResolverInputTypes["SortOrder"] | undefined | null,
	state?: ResolverInputTypes["SortOrder"] | undefined | null,
	zip?: ResolverInputTypes["SortOrder"] | undefined | null,
	sublocation?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["LinkSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	label?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	type?: ResolverInputTypes["SortOrder"] | undefined | null,
	page?: ResolverInputTypes["SortOrder"] | undefined | null,
	url?: ResolverInputTypes["SortOrder"] | undefined | null,
	email?: ResolverInputTypes["SortOrder"] | undefined | null,
	phone?: ResolverInputTypes["SortOrder"] | undefined | null,
	new_tab?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["LeaderSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	position?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	category?: ResolverInputTypes["SortOrder"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	image?: ResolverInputTypes["ImageSorting"] | undefined | null,
	video?: ResolverInputTypes["FileSorting"] | undefined | null
};
	["FileSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	media?: ResolverInputTypes["GlobalDocumentReferenceSorting"] | undefined | null
};
	["DeepDiveFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	slug?: ResolverInputTypes["SlugFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedPortableTextFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageContentFilter"] | undefined | null,
	start_date?: ResolverInputTypes["DateFilter"] | undefined | null,
	end_date?: ResolverInputTypes["DateFilter"] | undefined | null,
	accepting_new_students?: ResolverInputTypes["BooleanFilter"] | undefined | null
};
	["DateFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ResolverInputTypes["Date"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DeepDiveSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	slug?: ResolverInputTypes["SlugSorting"] | undefined | null,
	description?: ResolverInputTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: ResolverInputTypes["ImageContentSorting"] | undefined | null,
	start_date?: ResolverInputTypes["SortOrder"] | undefined | null,
	end_date?: ResolverInputTypes["SortOrder"] | undefined | null,
	accepting_new_students?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["SlugSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	current?: ResolverInputTypes["SortOrder"] | undefined | null,
	source?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["LocalizedPortableTextSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["MinistrySorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	name?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	slug?: ResolverInputTypes["SlugSorting"] | undefined | null,
	scripture?: ResolverInputTypes["ScriptureSorting"] | undefined | null,
	description?: ResolverInputTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: ResolverInputTypes["ImageContentSorting"] | undefined | null
};
	["ScriptureSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	passage?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	verse?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null
};
	["PromoBannerFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	header?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	title?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	link?: ResolverInputTypes["LinkFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageContentFilter"] | undefined | null,
	video?: ResolverInputTypes["FileFilter"] | undefined | null
};
	["PromoBannerSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	header?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	title?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	link?: ResolverInputTypes["LinkSorting"] | undefined | null,
	image?: ResolverInputTypes["ImageContentSorting"] | undefined | null,
	video?: ResolverInputTypes["FileSorting"] | undefined | null
};
	["TestimonialFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	contact?: ResolverInputTypes["ContactFilter"] | undefined | null,
	position?: ResolverInputTypes["StringFilter"] | undefined | null,
	main_point?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	statement?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	image?: ResolverInputTypes["ImageFilter"] | undefined | null
};
	["TestimonialSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	position?: ResolverInputTypes["SortOrder"] | undefined | null,
	main_point?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	statement?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	image?: ResolverInputTypes["ImageSorting"] | undefined | null
};
	["ResourceFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null,
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	title?: ResolverInputTypes["LocalizedStringFilter"] | undefined | null,
	type?: ResolverInputTypes["StringFilter"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextFilter"] | undefined | null,
	category?: ResolverInputTypes["StringFilter"] | undefined | null,
	file?: ResolverInputTypes["FileFilter"] | undefined | null,
	url?: ResolverInputTypes["StringFilter"] | undefined | null,
	email?: ResolverInputTypes["StringFilter"] | undefined | null,
	phone?: ResolverInputTypes["StringFilter"] | undefined | null,
	address?: ResolverInputTypes["LocationFilter"] | undefined | null,
	is_active?: ResolverInputTypes["BooleanFilter"] | undefined | null
};
	["ResourceSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null,
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	title?: ResolverInputTypes["LocalizedStringSorting"] | undefined | null,
	type?: ResolverInputTypes["SortOrder"] | undefined | null,
	description?: ResolverInputTypes["LocalizedTextSorting"] | undefined | null,
	category?: ResolverInputTypes["SortOrder"] | undefined | null,
	file?: ResolverInputTypes["FileSorting"] | undefined | null,
	url?: ResolverInputTypes["SortOrder"] | undefined | null,
	email?: ResolverInputTypes["SortOrder"] | undefined | null,
	phone?: ResolverInputTypes["SortOrder"] | undefined | null,
	address?: ResolverInputTypes["LocationSorting"] | undefined | null,
	is_active?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["DocumentFilter"]: {
	/** Apply filters on document level */
	_?: ResolverInputTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ResolverInputTypes["IDFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_createdAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ResolverInputTypes["DatetimeFilter"] | undefined | null,
	_rev?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["DocumentSorting"]: {
	_id?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_createdAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_updatedAt?: ResolverInputTypes["SortOrder"] | undefined | null,
	_rev?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["Block"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	children?:ResolverInputTypes["Span"],
	style?:boolean | `@${string}`,
	listItem?:boolean | `@${string}`,
	level?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["Span"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	marks?:boolean | `@${string}`,
	text?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["CrossDatasetReference"]: AliasType<{
	_key?:boolean | `@${string}`,
	_type?:boolean | `@${string}`,
	_ref?:boolean | `@${string}`,
	_weak?:boolean | `@${string}`,
	_dataset?:boolean | `@${string}`,
	_projectId?:boolean | `@${string}`,
		__typename?: boolean | `@${string}`
}>;
	["IntFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["CrossDatasetReferenceFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	_ref?: ResolverInputTypes["StringFilter"] | undefined | null,
	_weak?: ResolverInputTypes["BooleanFilter"] | undefined | null,
	_dataset?: ResolverInputTypes["StringFilter"] | undefined | null,
	_projectId?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["MeetingDetailsFilter"]: {
	_key?: ResolverInputTypes["StringFilter"] | undefined | null,
	_type?: ResolverInputTypes["StringFilter"] | undefined | null,
	day?: ResolverInputTypes["StringFilter"] | undefined | null,
	time?: ResolverInputTypes["StringFilter"] | undefined | null,
	attendance_type?: ResolverInputTypes["StringFilter"] | undefined | null
};
	["CrossDatasetReferenceSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	_ref?: ResolverInputTypes["SortOrder"] | undefined | null,
	_weak?: ResolverInputTypes["SortOrder"] | undefined | null,
	_dataset?: ResolverInputTypes["SortOrder"] | undefined | null,
	_projectId?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["MeetingDetailsSorting"]: {
	_key?: ResolverInputTypes["SortOrder"] | undefined | null,
	_type?: ResolverInputTypes["SortOrder"] | undefined | null,
	day?: ResolverInputTypes["SortOrder"] | undefined | null,
	time?: ResolverInputTypes["SortOrder"] | undefined | null,
	attendance_type?: ResolverInputTypes["SortOrder"] | undefined | null
};
	["ID"]:unknown
  }

export type ModelTypes = {
    ["schema"]: {
	query?: ModelTypes["RootQuery"] | undefined | null
};
	["RootQuery"]: {
		SanityImageAsset?: ModelTypes["SanityImageAsset"] | undefined | null,
	SanityFileAsset?: ModelTypes["SanityFileAsset"] | undefined | null,
	EventRental?: ModelTypes["EventRental"] | undefined | null,
	PrayerRequest?: ModelTypes["PrayerRequest"] | undefined | null,
	GiftAssessment?: ModelTypes["GiftAssessment"] | undefined | null,
	VisitorFeedback?: ModelTypes["VisitorFeedback"] | undefined | null,
	MinistryConnection?: ModelTypes["MinistryConnection"] | undefined | null,
	AccessibilityRequest?: ModelTypes["AccessibilityRequest"] | undefined | null,
	NextGenGuardianInquiry?: ModelTypes["NextGenGuardianInquiry"] | undefined | null,
	WeExperienceRegistration?: ModelTypes["WeExperienceRegistration"] | undefined | null,
	Contact?: ModelTypes["Contact"] | undefined | null,
	Event?: ModelTypes["Event"] | undefined | null,
	Leader?: ModelTypes["Leader"] | undefined | null,
	DeepDive?: ModelTypes["DeepDive"] | undefined | null,
	Ministry?: ModelTypes["Ministry"] | undefined | null,
	PromoBanner?: ModelTypes["PromoBanner"] | undefined | null,
	Testimonial?: ModelTypes["Testimonial"] | undefined | null,
	Resource?: ModelTypes["Resource"] | undefined | null,
	Document?: ModelTypes["Document"] | undefined | null,
	allSanityImageAsset: Array<ModelTypes["SanityImageAsset"]>,
	allSanityFileAsset: Array<ModelTypes["SanityFileAsset"]>,
	allEventRental: Array<ModelTypes["EventRental"]>,
	allPrayerRequest: Array<ModelTypes["PrayerRequest"]>,
	allGiftAssessment: Array<ModelTypes["GiftAssessment"]>,
	allVisitorFeedback: Array<ModelTypes["VisitorFeedback"]>,
	allMinistryConnection: Array<ModelTypes["MinistryConnection"]>,
	allAccessibilityRequest: Array<ModelTypes["AccessibilityRequest"]>,
	allNextGenGuardianInquiry: Array<ModelTypes["NextGenGuardianInquiry"]>,
	allWeExperienceRegistration: Array<ModelTypes["WeExperienceRegistration"]>,
	allContact: Array<ModelTypes["Contact"]>,
	allEvent: Array<ModelTypes["Event"]>,
	allLeader: Array<ModelTypes["Leader"]>,
	allDeepDive: Array<ModelTypes["DeepDive"]>,
	allMinistry: Array<ModelTypes["Ministry"]>,
	allPromoBanner: Array<ModelTypes["PromoBanner"]>,
	allTestimonial: Array<ModelTypes["Testimonial"]>,
	allResource: Array<ModelTypes["Resource"]>,
	allDocument: Array<ModelTypes["Document"]>
};
	["SanityImageAsset"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	originalFilename?: string | undefined | null,
	label?: string | undefined | null,
	title?: string | undefined | null,
	description?: string | undefined | null,
	altText?: string | undefined | null,
	sha1hash?: string | undefined | null,
	extension?: string | undefined | null,
	mimeType?: string | undefined | null,
	size?: number | undefined | null,
	assetId?: string | undefined | null,
	uploadId?: string | undefined | null,
	path?: string | undefined | null,
	url?: string | undefined | null,
	metadata?: ModelTypes["SanityImageMetadata"] | undefined | null,
	source?: ModelTypes["SanityAssetSourceData"] | undefined | null
};
	/** A Sanity document */
["Document"]: ModelTypes["SanityImageAsset"] | ModelTypes["SanityFileAsset"] | ModelTypes["EventRental"] | ModelTypes["Contact"] | ModelTypes["PrayerRequest"] | ModelTypes["GiftAssessment"] | ModelTypes["VisitorFeedback"] | ModelTypes["MinistryConnection"] | ModelTypes["AccessibilityRequest"] | ModelTypes["NextGenGuardianInquiry"] | ModelTypes["WeExperienceRegistration"] | ModelTypes["Event"] | ModelTypes["Ministry"] | ModelTypes["Leader"] | ModelTypes["Resource"] | ModelTypes["DeepDive"] | ModelTypes["PromoBanner"] | ModelTypes["Testimonial"];
	/** A date-time string at UTC, such as 2007-12-03T10:15:30Z, compliant with the `date-time` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["DateTime"]:any;
	["SanityImageMetadata"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	location?: ModelTypes["Geopoint"] | undefined | null,
	dimensions?: ModelTypes["SanityImageDimensions"] | undefined | null,
	palette?: ModelTypes["SanityImagePalette"] | undefined | null,
	lqip?: string | undefined | null,
	blurHash?: string | undefined | null,
	hasAlpha?: boolean | undefined | null,
	isOpaque?: boolean | undefined | null
};
	["Geopoint"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	lat?: number | undefined | null,
	lng?: number | undefined | null,
	alt?: number | undefined | null
};
	["SanityImageDimensions"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	height?: number | undefined | null,
	width?: number | undefined | null,
	aspectRatio?: number | undefined | null
};
	["SanityImagePalette"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	darkMuted?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	lightVibrant?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	darkVibrant?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	vibrant?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	dominant?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	lightMuted?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null,
	muted?: ModelTypes["SanityImagePaletteSwatch"] | undefined | null
};
	["SanityImagePaletteSwatch"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	background?: string | undefined | null,
	foreground?: string | undefined | null,
	population?: number | undefined | null,
	title?: string | undefined | null
};
	["SanityAssetSourceData"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	/** A canonical name for the source this asset is originating from */
	name?: string | undefined | null,
	/** The unique ID for the asset within the originating source so you can programatically find back to it */
	id?: string | undefined | null,
	/** A URL to find more information about this asset in the originating source */
	url?: string | undefined | null
};
	["SanityFileAsset"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	originalFilename?: string | undefined | null,
	label?: string | undefined | null,
	title?: string | undefined | null,
	description?: string | undefined | null,
	altText?: string | undefined | null,
	sha1hash?: string | undefined | null,
	extension?: string | undefined | null,
	mimeType?: string | undefined | null,
	size?: number | undefined | null,
	assetId?: string | undefined | null,
	uploadId?: string | undefined | null,
	path?: string | undefined | null,
	url?: string | undefined | null,
	source?: ModelTypes["SanityAssetSourceData"] | undefined | null
};
	["EventRental"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	purpose_for_rental?: string | undefined | null,
	describe_your_event?: string | undefined | null,
	phone?: string | undefined | null,
	email?: string | undefined | null,
	company_name?: string | undefined | null,
	company_phone?: string | undefined | null,
	referred?: string | undefined | null,
	referred_by?: string | undefined | null
};
	["Contact"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	first_name?: string | undefined | null,
	last_name?: string | undefined | null,
	phone?: string | undefined | null,
	email?: string | undefined | null
};
	["PrayerRequest"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	request_email_back?: string | undefined | null,
	request?: string | undefined | null
};
	["GiftAssessment"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	dominate_gifts?: string | undefined | null,
	subordinate_gifts?: string | undefined | null,
	ministries_involved_in?: string | undefined | null,
	change_in_ministry?: string | undefined | null,
	lay_or_clergy?: string | undefined | null
};
	["VisitorFeedback"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	feedback?: string | undefined | null
};
	["MinistryConnection"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	ministry_interests?: Array<string | undefined | null> | undefined | null
};
	["AccessibilityRequest"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	page_url?: string | undefined | null,
	description?: string | undefined | null,
	assistance_requested?: string | undefined | null,
	status?: string | undefined | null
};
	["NextGenGuardianInquiry"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	questions?: string | undefined | null
};
	["WeExperienceRegistration"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	participants?: Array<ModelTypes["Contact"] | undefined | null> | undefined | null,
	childcare_needed?: string | undefined | null,
	attending_children?: Array<string | undefined | null> | undefined | null,
	additional_notes?: string | undefined | null,
	event_name?: string | undefined | null,
	event_date?: ModelTypes["DateTime"] | undefined | null,
	event_id?: string | undefined | null
};
	["Event"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: ModelTypes["LocalizedString"] | undefined | null,
	description?: ModelTypes["LocalizedText"] | undefined | null,
	start_date_time?: ModelTypes["DateTime"] | undefined | null,
	end_date_time?: ModelTypes["DateTime"] | undefined | null,
	categories?: Array<string | undefined | null> | undefined | null,
	image?: ModelTypes["ImageContent"] | undefined | null,
	location?: ModelTypes["Location"] | undefined | null,
	ministry?: ModelTypes["Ministry"] | undefined | null,
	organization?: string | undefined | null,
	registration_enabled?: boolean | undefined | null,
	registration_deadline?: ModelTypes["DateTime"] | undefined | null,
	cost?: ModelTypes["LocalizedString"] | undefined | null,
	link?: ModelTypes["Link"] | undefined | null,
	signup_instructions?: ModelTypes["LocalizedText"] | undefined | null,
	help_needed?: Array<ModelTypes["LocalizedString"] | undefined | null> | undefined | null,
	additional_notes?: ModelTypes["LocalizedText"] | undefined | null
};
	["LocalizedString"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	en?: string | undefined | null,
	es?: string | undefined | null
};
	["LocalizedText"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	en?: string | undefined | null,
	es?: string | undefined | null
};
	["ImageContent"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	src?: ModelTypes["Image"] | undefined | null,
	alt?: ModelTypes["LocalizedString"] | undefined | null
};
	["Image"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	asset?: ModelTypes["SanityImageAsset"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReference"] | undefined | null,
	hotspot?: ModelTypes["SanityImageHotspot"] | undefined | null,
	crop?: ModelTypes["SanityImageCrop"] | undefined | null
};
	["GlobalDocumentReference"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	_ref?: string | undefined | null,
	_weak?: boolean | undefined | null
};
	["SanityImageHotspot"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	x?: number | undefined | null,
	y?: number | undefined | null,
	height?: number | undefined | null,
	width?: number | undefined | null
};
	["SanityImageCrop"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	top?: number | undefined | null,
	bottom?: number | undefined | null,
	left?: number | undefined | null,
	right?: number | undefined | null
};
	["Location"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	name?: string | undefined | null,
	address?: string | undefined | null,
	city?: string | undefined | null,
	state?: string | undefined | null,
	zip?: string | undefined | null,
	/** e.g., "Room 204", "Fellowship Hall", "Building B, 2nd floor" */
	sublocation?: string | undefined | null
};
	["Ministry"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: ModelTypes["LocalizedString"] | undefined | null,
	slug?: ModelTypes["Slug"] | undefined | null,
	scripture?: ModelTypes["Scripture"] | undefined | null,
	description?: ModelTypes["LocalizedPortableText"] | undefined | null,
	coordinators?: Array<ModelTypes["Leader"] | undefined | null> | undefined | null,
	coach?: ModelTypes["Leader"] | undefined | null,
	image?: ModelTypes["ImageContent"] | undefined | null,
	resources?: Array<ModelTypes["Resource"] | undefined | null> | undefined | null
};
	["Slug"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	current?: string | undefined | null,
	source?: string | undefined | null
};
	["Scripture"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	passage?: ModelTypes["LocalizedText"] | undefined | null,
	verse?: ModelTypes["LocalizedString"] | undefined | null
};
	["LocalizedPortableText"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	enRaw?: ModelTypes["JSON"] | undefined | null,
	esRaw?: ModelTypes["JSON"] | undefined | null
};
	/** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
["JSON"]:any;
	["Leader"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	position?: ModelTypes["LocalizedString"] | undefined | null,
	category?: string | undefined | null,
	description?: ModelTypes["LocalizedText"] | undefined | null,
	image?: ModelTypes["Image"] | undefined | null,
	video?: ModelTypes["File"] | undefined | null
};
	["File"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	asset?: ModelTypes["SanityFileAsset"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReference"] | undefined | null
};
	["Resource"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	title?: ModelTypes["LocalizedString"] | undefined | null,
	type?: string | undefined | null,
	description?: ModelTypes["LocalizedText"] | undefined | null,
	category?: string | undefined | null,
	file?: ModelTypes["File"] | undefined | null,
	url?: string | undefined | null,
	email?: string | undefined | null,
	phone?: string | undefined | null,
	address?: ModelTypes["Location"] | undefined | null,
	/** Toggle to hide the resource from the website without deleting it. */
	is_active?: boolean | undefined | null
};
	["Link"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	label?: ModelTypes["LocalizedString"] | undefined | null,
	type?: string | undefined | null,
	page?: string | undefined | null,
	/** Example: https://example.com */
	url?: string | undefined | null,
	email?: string | undefined | null,
	phone?: string | undefined | null,
	new_tab?: boolean | undefined | null
};
	["DeepDive"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: ModelTypes["LocalizedString"] | undefined | null,
	slug?: ModelTypes["Slug"] | undefined | null,
	description?: ModelTypes["LocalizedPortableText"] | undefined | null,
	instructors?: Array<ModelTypes["Leader"] | undefined | null> | undefined | null,
	image?: ModelTypes["ImageContent"] | undefined | null,
	start_date?: ModelTypes["Date"] | undefined | null,
	end_date?: ModelTypes["Date"] | undefined | null,
	required_materials?: Array<ModelTypes["LocalizedString"] | undefined | null> | undefined | null,
	meeting_details?: Array<ModelTypes["MeetingDetails"] | undefined | null> | undefined | null,
	/** Is this course actively accepting new Students? */
	accepting_new_students?: boolean | undefined | null
};
	/** A date string, such as 2007-12-03, compliant with the `full-date` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["Date"]:any;
	["MeetingDetails"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	day?: string | undefined | null,
	/** Example: 7:00 PM */
	time?: string | undefined | null,
	attendance_type?: string | undefined | null
};
	["PromoBanner"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	header?: ModelTypes["LocalizedString"] | undefined | null,
	title?: ModelTypes["LocalizedString"] | undefined | null,
	description?: ModelTypes["LocalizedText"] | undefined | null,
	link?: ModelTypes["Link"] | undefined | null,
	image?: ModelTypes["ImageContent"] | undefined | null,
	video?: ModelTypes["File"] | undefined | null
};
	["Testimonial"]: {
		/** Document ID */
	_id?: ModelTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: ModelTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: ModelTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: ModelTypes["Contact"] | undefined | null,
	/** Select a position this person belongs to. */
	position?: string | undefined | null,
	main_point?: ModelTypes["LocalizedText"] | undefined | null,
	statement?: ModelTypes["LocalizedText"] | undefined | null,
	image?: ModelTypes["Image"] | undefined | null
};
	["SanityImageAssetFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	originalFilename?: ModelTypes["StringFilter"] | undefined | null,
	label?: ModelTypes["StringFilter"] | undefined | null,
	title?: ModelTypes["StringFilter"] | undefined | null,
	description?: ModelTypes["StringFilter"] | undefined | null,
	altText?: ModelTypes["StringFilter"] | undefined | null,
	sha1hash?: ModelTypes["StringFilter"] | undefined | null,
	extension?: ModelTypes["StringFilter"] | undefined | null,
	mimeType?: ModelTypes["StringFilter"] | undefined | null,
	size?: ModelTypes["FloatFilter"] | undefined | null,
	assetId?: ModelTypes["StringFilter"] | undefined | null,
	uploadId?: ModelTypes["StringFilter"] | undefined | null,
	path?: ModelTypes["StringFilter"] | undefined | null,
	url?: ModelTypes["StringFilter"] | undefined | null,
	metadata?: ModelTypes["SanityImageMetadataFilter"] | undefined | null,
	source?: ModelTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["Sanity_DocumentFilter"]: {
	/** All documents referencing the given document ID. */
	references?: ModelTypes["ID"] | undefined | null,
	/** All documents that are drafts. */
	is_draft?: boolean | undefined | null
};
	["IDFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ModelTypes["ID"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ModelTypes["ID"] | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: ModelTypes["ID"] | undefined | null,
	in?: Array<ModelTypes["ID"]> | undefined | null,
	nin?: Array<ModelTypes["ID"]> | undefined | null
};
	["StringFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: string | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: string | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: string | undefined | null,
	in?: Array<string> | undefined | null,
	nin?: Array<string> | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DatetimeFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ModelTypes["DateTime"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["FloatFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityImageMetadataFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	location?: ModelTypes["GeopointFilter"] | undefined | null,
	dimensions?: ModelTypes["SanityImageDimensionsFilter"] | undefined | null,
	palette?: ModelTypes["SanityImagePaletteFilter"] | undefined | null,
	lqip?: ModelTypes["StringFilter"] | undefined | null,
	blurHash?: ModelTypes["StringFilter"] | undefined | null,
	hasAlpha?: ModelTypes["BooleanFilter"] | undefined | null,
	isOpaque?: ModelTypes["BooleanFilter"] | undefined | null
};
	["GeopointFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	lat?: ModelTypes["FloatFilter"] | undefined | null,
	lng?: ModelTypes["FloatFilter"] | undefined | null,
	alt?: ModelTypes["FloatFilter"] | undefined | null
};
	["SanityImageDimensionsFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	height?: ModelTypes["FloatFilter"] | undefined | null,
	width?: ModelTypes["FloatFilter"] | undefined | null,
	aspectRatio?: ModelTypes["FloatFilter"] | undefined | null
};
	["SanityImagePaletteFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	darkMuted?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightVibrant?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	darkVibrant?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	vibrant?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	dominant?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightMuted?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	muted?: ModelTypes["SanityImagePaletteSwatchFilter"] | undefined | null
};
	["SanityImagePaletteSwatchFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	background?: ModelTypes["StringFilter"] | undefined | null,
	foreground?: ModelTypes["StringFilter"] | undefined | null,
	population?: ModelTypes["FloatFilter"] | undefined | null,
	title?: ModelTypes["StringFilter"] | undefined | null
};
	["BooleanFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: boolean | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: boolean | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityAssetSourceDataFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	name?: ModelTypes["StringFilter"] | undefined | null,
	id?: ModelTypes["StringFilter"] | undefined | null,
	url?: ModelTypes["StringFilter"] | undefined | null
};
	["SanityImageAssetSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	originalFilename?: ModelTypes["SortOrder"] | undefined | null,
	label?: ModelTypes["SortOrder"] | undefined | null,
	title?: ModelTypes["SortOrder"] | undefined | null,
	description?: ModelTypes["SortOrder"] | undefined | null,
	altText?: ModelTypes["SortOrder"] | undefined | null,
	sha1hash?: ModelTypes["SortOrder"] | undefined | null,
	extension?: ModelTypes["SortOrder"] | undefined | null,
	mimeType?: ModelTypes["SortOrder"] | undefined | null,
	size?: ModelTypes["SortOrder"] | undefined | null,
	assetId?: ModelTypes["SortOrder"] | undefined | null,
	uploadId?: ModelTypes["SortOrder"] | undefined | null,
	path?: ModelTypes["SortOrder"] | undefined | null,
	url?: ModelTypes["SortOrder"] | undefined | null,
	metadata?: ModelTypes["SanityImageMetadataSorting"] | undefined | null,
	source?: ModelTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["SortOrder"]:SortOrder;
	["SanityImageMetadataSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	location?: ModelTypes["GeopointSorting"] | undefined | null,
	dimensions?: ModelTypes["SanityImageDimensionsSorting"] | undefined | null,
	palette?: ModelTypes["SanityImagePaletteSorting"] | undefined | null,
	lqip?: ModelTypes["SortOrder"] | undefined | null,
	blurHash?: ModelTypes["SortOrder"] | undefined | null,
	hasAlpha?: ModelTypes["SortOrder"] | undefined | null,
	isOpaque?: ModelTypes["SortOrder"] | undefined | null
};
	["GeopointSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	lat?: ModelTypes["SortOrder"] | undefined | null,
	lng?: ModelTypes["SortOrder"] | undefined | null,
	alt?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityImageDimensionsSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	height?: ModelTypes["SortOrder"] | undefined | null,
	width?: ModelTypes["SortOrder"] | undefined | null,
	aspectRatio?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityImagePaletteSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	darkMuted?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightVibrant?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	darkVibrant?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	vibrant?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	dominant?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightMuted?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	muted?: ModelTypes["SanityImagePaletteSwatchSorting"] | undefined | null
};
	["SanityImagePaletteSwatchSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	background?: ModelTypes["SortOrder"] | undefined | null,
	foreground?: ModelTypes["SortOrder"] | undefined | null,
	population?: ModelTypes["SortOrder"] | undefined | null,
	title?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityAssetSourceDataSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	name?: ModelTypes["SortOrder"] | undefined | null,
	id?: ModelTypes["SortOrder"] | undefined | null,
	url?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityFileAssetFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	originalFilename?: ModelTypes["StringFilter"] | undefined | null,
	label?: ModelTypes["StringFilter"] | undefined | null,
	title?: ModelTypes["StringFilter"] | undefined | null,
	description?: ModelTypes["StringFilter"] | undefined | null,
	altText?: ModelTypes["StringFilter"] | undefined | null,
	sha1hash?: ModelTypes["StringFilter"] | undefined | null,
	extension?: ModelTypes["StringFilter"] | undefined | null,
	mimeType?: ModelTypes["StringFilter"] | undefined | null,
	size?: ModelTypes["FloatFilter"] | undefined | null,
	assetId?: ModelTypes["StringFilter"] | undefined | null,
	uploadId?: ModelTypes["StringFilter"] | undefined | null,
	path?: ModelTypes["StringFilter"] | undefined | null,
	url?: ModelTypes["StringFilter"] | undefined | null,
	source?: ModelTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["SanityFileAssetSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	originalFilename?: ModelTypes["SortOrder"] | undefined | null,
	label?: ModelTypes["SortOrder"] | undefined | null,
	title?: ModelTypes["SortOrder"] | undefined | null,
	description?: ModelTypes["SortOrder"] | undefined | null,
	altText?: ModelTypes["SortOrder"] | undefined | null,
	sha1hash?: ModelTypes["SortOrder"] | undefined | null,
	extension?: ModelTypes["SortOrder"] | undefined | null,
	mimeType?: ModelTypes["SortOrder"] | undefined | null,
	size?: ModelTypes["SortOrder"] | undefined | null,
	assetId?: ModelTypes["SortOrder"] | undefined | null,
	uploadId?: ModelTypes["SortOrder"] | undefined | null,
	path?: ModelTypes["SortOrder"] | undefined | null,
	url?: ModelTypes["SortOrder"] | undefined | null,
	source?: ModelTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["EventRentalFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	purpose_for_rental?: ModelTypes["StringFilter"] | undefined | null,
	describe_your_event?: ModelTypes["StringFilter"] | undefined | null,
	phone?: ModelTypes["StringFilter"] | undefined | null,
	email?: ModelTypes["StringFilter"] | undefined | null,
	company_name?: ModelTypes["StringFilter"] | undefined | null,
	company_phone?: ModelTypes["StringFilter"] | undefined | null,
	referred?: ModelTypes["StringFilter"] | undefined | null,
	referred_by?: ModelTypes["StringFilter"] | undefined | null
};
	["ContactFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	first_name?: ModelTypes["StringFilter"] | undefined | null,
	last_name?: ModelTypes["StringFilter"] | undefined | null,
	phone?: ModelTypes["StringFilter"] | undefined | null,
	email?: ModelTypes["StringFilter"] | undefined | null
};
	["EventRentalSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	purpose_for_rental?: ModelTypes["SortOrder"] | undefined | null,
	describe_your_event?: ModelTypes["SortOrder"] | undefined | null,
	phone?: ModelTypes["SortOrder"] | undefined | null,
	email?: ModelTypes["SortOrder"] | undefined | null,
	company_name?: ModelTypes["SortOrder"] | undefined | null,
	company_phone?: ModelTypes["SortOrder"] | undefined | null,
	referred?: ModelTypes["SortOrder"] | undefined | null,
	referred_by?: ModelTypes["SortOrder"] | undefined | null
};
	["PrayerRequestFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	request_email_back?: ModelTypes["StringFilter"] | undefined | null,
	request?: ModelTypes["StringFilter"] | undefined | null
};
	["PrayerRequestSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	request_email_back?: ModelTypes["SortOrder"] | undefined | null,
	request?: ModelTypes["SortOrder"] | undefined | null
};
	["GiftAssessmentFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	dominate_gifts?: ModelTypes["StringFilter"] | undefined | null,
	subordinate_gifts?: ModelTypes["StringFilter"] | undefined | null,
	ministries_involved_in?: ModelTypes["StringFilter"] | undefined | null,
	change_in_ministry?: ModelTypes["StringFilter"] | undefined | null,
	lay_or_clergy?: ModelTypes["StringFilter"] | undefined | null
};
	["GiftAssessmentSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	dominate_gifts?: ModelTypes["SortOrder"] | undefined | null,
	subordinate_gifts?: ModelTypes["SortOrder"] | undefined | null,
	ministries_involved_in?: ModelTypes["SortOrder"] | undefined | null,
	change_in_ministry?: ModelTypes["SortOrder"] | undefined | null,
	lay_or_clergy?: ModelTypes["SortOrder"] | undefined | null
};
	["VisitorFeedbackFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	feedback?: ModelTypes["StringFilter"] | undefined | null
};
	["VisitorFeedbackSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	feedback?: ModelTypes["SortOrder"] | undefined | null
};
	["MinistryConnectionFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null
};
	["MinistryConnectionSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null
};
	["AccessibilityRequestFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	page_url?: ModelTypes["StringFilter"] | undefined | null,
	description?: ModelTypes["StringFilter"] | undefined | null,
	assistance_requested?: ModelTypes["StringFilter"] | undefined | null,
	status?: ModelTypes["StringFilter"] | undefined | null
};
	["AccessibilityRequestSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	page_url?: ModelTypes["SortOrder"] | undefined | null,
	description?: ModelTypes["SortOrder"] | undefined | null,
	assistance_requested?: ModelTypes["SortOrder"] | undefined | null,
	status?: ModelTypes["SortOrder"] | undefined | null
};
	["NextGenGuardianInquiryFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	questions?: ModelTypes["StringFilter"] | undefined | null
};
	["NextGenGuardianInquirySorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	questions?: ModelTypes["SortOrder"] | undefined | null
};
	["WeExperienceRegistrationFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	childcare_needed?: ModelTypes["StringFilter"] | undefined | null,
	additional_notes?: ModelTypes["StringFilter"] | undefined | null,
	event_name?: ModelTypes["StringFilter"] | undefined | null,
	event_date?: ModelTypes["DatetimeFilter"] | undefined | null,
	event_id?: ModelTypes["StringFilter"] | undefined | null
};
	["WeExperienceRegistrationSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	childcare_needed?: ModelTypes["SortOrder"] | undefined | null,
	additional_notes?: ModelTypes["SortOrder"] | undefined | null,
	event_name?: ModelTypes["SortOrder"] | undefined | null,
	event_date?: ModelTypes["SortOrder"] | undefined | null,
	event_id?: ModelTypes["SortOrder"] | undefined | null
};
	["ContactSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	first_name?: ModelTypes["SortOrder"] | undefined | null,
	last_name?: ModelTypes["SortOrder"] | undefined | null,
	phone?: ModelTypes["SortOrder"] | undefined | null,
	email?: ModelTypes["SortOrder"] | undefined | null
};
	["EventFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	name?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	description?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	start_date_time?: ModelTypes["DatetimeFilter"] | undefined | null,
	end_date_time?: ModelTypes["DatetimeFilter"] | undefined | null,
	image?: ModelTypes["ImageContentFilter"] | undefined | null,
	location?: ModelTypes["LocationFilter"] | undefined | null,
	ministry?: ModelTypes["MinistryFilter"] | undefined | null,
	organization?: ModelTypes["StringFilter"] | undefined | null,
	registration_enabled?: ModelTypes["BooleanFilter"] | undefined | null,
	registration_deadline?: ModelTypes["DatetimeFilter"] | undefined | null,
	cost?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	link?: ModelTypes["LinkFilter"] | undefined | null,
	signup_instructions?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	additional_notes?: ModelTypes["LocalizedTextFilter"] | undefined | null
};
	["LocalizedStringFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	en?: ModelTypes["StringFilter"] | undefined | null,
	es?: ModelTypes["StringFilter"] | undefined | null
};
	["LocalizedTextFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	en?: ModelTypes["StringFilter"] | undefined | null,
	es?: ModelTypes["StringFilter"] | undefined | null
};
	["ImageContentFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	src?: ModelTypes["ImageFilter"] | undefined | null,
	alt?: ModelTypes["LocalizedStringFilter"] | undefined | null
};
	["ImageFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	asset?: ModelTypes["SanityImageAssetFilter"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReferenceFilter"] | undefined | null,
	hotspot?: ModelTypes["SanityImageHotspotFilter"] | undefined | null,
	crop?: ModelTypes["SanityImageCropFilter"] | undefined | null
};
	["GlobalDocumentReferenceFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_ref?: ModelTypes["StringFilter"] | undefined | null,
	_weak?: ModelTypes["BooleanFilter"] | undefined | null
};
	["SanityImageHotspotFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	x?: ModelTypes["FloatFilter"] | undefined | null,
	y?: ModelTypes["FloatFilter"] | undefined | null,
	height?: ModelTypes["FloatFilter"] | undefined | null,
	width?: ModelTypes["FloatFilter"] | undefined | null
};
	["SanityImageCropFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	top?: ModelTypes["FloatFilter"] | undefined | null,
	bottom?: ModelTypes["FloatFilter"] | undefined | null,
	left?: ModelTypes["FloatFilter"] | undefined | null,
	right?: ModelTypes["FloatFilter"] | undefined | null
};
	["LocationFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	name?: ModelTypes["StringFilter"] | undefined | null,
	address?: ModelTypes["StringFilter"] | undefined | null,
	city?: ModelTypes["StringFilter"] | undefined | null,
	state?: ModelTypes["StringFilter"] | undefined | null,
	zip?: ModelTypes["StringFilter"] | undefined | null,
	sublocation?: ModelTypes["StringFilter"] | undefined | null
};
	["MinistryFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	name?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	slug?: ModelTypes["SlugFilter"] | undefined | null,
	scripture?: ModelTypes["ScriptureFilter"] | undefined | null,
	description?: ModelTypes["LocalizedPortableTextFilter"] | undefined | null,
	coach?: ModelTypes["LeaderFilter"] | undefined | null,
	image?: ModelTypes["ImageContentFilter"] | undefined | null
};
	["SlugFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	current?: ModelTypes["StringFilter"] | undefined | null,
	source?: ModelTypes["StringFilter"] | undefined | null
};
	["ScriptureFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	passage?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	verse?: ModelTypes["LocalizedStringFilter"] | undefined | null
};
	["LocalizedPortableTextFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null
};
	["LeaderFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	position?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	category?: ModelTypes["StringFilter"] | undefined | null,
	description?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	image?: ModelTypes["ImageFilter"] | undefined | null,
	video?: ModelTypes["FileFilter"] | undefined | null
};
	["FileFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	asset?: ModelTypes["SanityFileAssetFilter"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReferenceFilter"] | undefined | null
};
	["LinkFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	label?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	type?: ModelTypes["StringFilter"] | undefined | null,
	page?: ModelTypes["StringFilter"] | undefined | null,
	url?: ModelTypes["StringFilter"] | undefined | null,
	email?: ModelTypes["StringFilter"] | undefined | null,
	phone?: ModelTypes["StringFilter"] | undefined | null,
	new_tab?: ModelTypes["BooleanFilter"] | undefined | null
};
	["EventSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	name?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	description?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	start_date_time?: ModelTypes["SortOrder"] | undefined | null,
	end_date_time?: ModelTypes["SortOrder"] | undefined | null,
	image?: ModelTypes["ImageContentSorting"] | undefined | null,
	location?: ModelTypes["LocationSorting"] | undefined | null,
	organization?: ModelTypes["SortOrder"] | undefined | null,
	registration_enabled?: ModelTypes["SortOrder"] | undefined | null,
	registration_deadline?: ModelTypes["SortOrder"] | undefined | null,
	cost?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	link?: ModelTypes["LinkSorting"] | undefined | null,
	signup_instructions?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	additional_notes?: ModelTypes["LocalizedTextSorting"] | undefined | null
};
	["LocalizedStringSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	en?: ModelTypes["SortOrder"] | undefined | null,
	es?: ModelTypes["SortOrder"] | undefined | null
};
	["LocalizedTextSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	en?: ModelTypes["SortOrder"] | undefined | null,
	es?: ModelTypes["SortOrder"] | undefined | null
};
	["ImageContentSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	src?: ModelTypes["ImageSorting"] | undefined | null,
	alt?: ModelTypes["LocalizedStringSorting"] | undefined | null
};
	["ImageSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReferenceSorting"] | undefined | null,
	hotspot?: ModelTypes["SanityImageHotspotSorting"] | undefined | null,
	crop?: ModelTypes["SanityImageCropSorting"] | undefined | null
};
	["GlobalDocumentReferenceSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_ref?: ModelTypes["SortOrder"] | undefined | null,
	_weak?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityImageHotspotSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	x?: ModelTypes["SortOrder"] | undefined | null,
	y?: ModelTypes["SortOrder"] | undefined | null,
	height?: ModelTypes["SortOrder"] | undefined | null,
	width?: ModelTypes["SortOrder"] | undefined | null
};
	["SanityImageCropSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	top?: ModelTypes["SortOrder"] | undefined | null,
	bottom?: ModelTypes["SortOrder"] | undefined | null,
	left?: ModelTypes["SortOrder"] | undefined | null,
	right?: ModelTypes["SortOrder"] | undefined | null
};
	["LocationSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	name?: ModelTypes["SortOrder"] | undefined | null,
	address?: ModelTypes["SortOrder"] | undefined | null,
	city?: ModelTypes["SortOrder"] | undefined | null,
	state?: ModelTypes["SortOrder"] | undefined | null,
	zip?: ModelTypes["SortOrder"] | undefined | null,
	sublocation?: ModelTypes["SortOrder"] | undefined | null
};
	["LinkSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	label?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	type?: ModelTypes["SortOrder"] | undefined | null,
	page?: ModelTypes["SortOrder"] | undefined | null,
	url?: ModelTypes["SortOrder"] | undefined | null,
	email?: ModelTypes["SortOrder"] | undefined | null,
	phone?: ModelTypes["SortOrder"] | undefined | null,
	new_tab?: ModelTypes["SortOrder"] | undefined | null
};
	["LeaderSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	position?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	category?: ModelTypes["SortOrder"] | undefined | null,
	description?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	image?: ModelTypes["ImageSorting"] | undefined | null,
	video?: ModelTypes["FileSorting"] | undefined | null
};
	["FileSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	media?: ModelTypes["GlobalDocumentReferenceSorting"] | undefined | null
};
	["DeepDiveFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	name?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	slug?: ModelTypes["SlugFilter"] | undefined | null,
	description?: ModelTypes["LocalizedPortableTextFilter"] | undefined | null,
	image?: ModelTypes["ImageContentFilter"] | undefined | null,
	start_date?: ModelTypes["DateFilter"] | undefined | null,
	end_date?: ModelTypes["DateFilter"] | undefined | null,
	accepting_new_students?: ModelTypes["BooleanFilter"] | undefined | null
};
	["DateFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: ModelTypes["Date"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DeepDiveSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	name?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	slug?: ModelTypes["SlugSorting"] | undefined | null,
	description?: ModelTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: ModelTypes["ImageContentSorting"] | undefined | null,
	start_date?: ModelTypes["SortOrder"] | undefined | null,
	end_date?: ModelTypes["SortOrder"] | undefined | null,
	accepting_new_students?: ModelTypes["SortOrder"] | undefined | null
};
	["SlugSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	current?: ModelTypes["SortOrder"] | undefined | null,
	source?: ModelTypes["SortOrder"] | undefined | null
};
	["LocalizedPortableTextSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null
};
	["MinistrySorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	name?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	slug?: ModelTypes["SlugSorting"] | undefined | null,
	scripture?: ModelTypes["ScriptureSorting"] | undefined | null,
	description?: ModelTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: ModelTypes["ImageContentSorting"] | undefined | null
};
	["ScriptureSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	passage?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	verse?: ModelTypes["LocalizedStringSorting"] | undefined | null
};
	["PromoBannerFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	header?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	title?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	description?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	link?: ModelTypes["LinkFilter"] | undefined | null,
	image?: ModelTypes["ImageContentFilter"] | undefined | null,
	video?: ModelTypes["FileFilter"] | undefined | null
};
	["PromoBannerSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	header?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	title?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	description?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	link?: ModelTypes["LinkSorting"] | undefined | null,
	image?: ModelTypes["ImageContentSorting"] | undefined | null,
	video?: ModelTypes["FileSorting"] | undefined | null
};
	["TestimonialFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	contact?: ModelTypes["ContactFilter"] | undefined | null,
	position?: ModelTypes["StringFilter"] | undefined | null,
	main_point?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	statement?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	image?: ModelTypes["ImageFilter"] | undefined | null
};
	["TestimonialSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	position?: ModelTypes["SortOrder"] | undefined | null,
	main_point?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	statement?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	image?: ModelTypes["ImageSorting"] | undefined | null
};
	["ResourceFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null,
	_key?: ModelTypes["StringFilter"] | undefined | null,
	title?: ModelTypes["LocalizedStringFilter"] | undefined | null,
	type?: ModelTypes["StringFilter"] | undefined | null,
	description?: ModelTypes["LocalizedTextFilter"] | undefined | null,
	category?: ModelTypes["StringFilter"] | undefined | null,
	file?: ModelTypes["FileFilter"] | undefined | null,
	url?: ModelTypes["StringFilter"] | undefined | null,
	email?: ModelTypes["StringFilter"] | undefined | null,
	phone?: ModelTypes["StringFilter"] | undefined | null,
	address?: ModelTypes["LocationFilter"] | undefined | null,
	is_active?: ModelTypes["BooleanFilter"] | undefined | null
};
	["ResourceSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null,
	_key?: ModelTypes["SortOrder"] | undefined | null,
	title?: ModelTypes["LocalizedStringSorting"] | undefined | null,
	type?: ModelTypes["SortOrder"] | undefined | null,
	description?: ModelTypes["LocalizedTextSorting"] | undefined | null,
	category?: ModelTypes["SortOrder"] | undefined | null,
	file?: ModelTypes["FileSorting"] | undefined | null,
	url?: ModelTypes["SortOrder"] | undefined | null,
	email?: ModelTypes["SortOrder"] | undefined | null,
	phone?: ModelTypes["SortOrder"] | undefined | null,
	address?: ModelTypes["LocationSorting"] | undefined | null,
	is_active?: ModelTypes["SortOrder"] | undefined | null
};
	["DocumentFilter"]: {
	/** Apply filters on document level */
	_?: ModelTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: ModelTypes["IDFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_createdAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: ModelTypes["DatetimeFilter"] | undefined | null,
	_rev?: ModelTypes["StringFilter"] | undefined | null
};
	["DocumentSorting"]: {
	_id?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_createdAt?: ModelTypes["SortOrder"] | undefined | null,
	_updatedAt?: ModelTypes["SortOrder"] | undefined | null,
	_rev?: ModelTypes["SortOrder"] | undefined | null
};
	["Block"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	children?: Array<ModelTypes["Span"] | undefined | null> | undefined | null,
	style?: string | undefined | null,
	listItem?: string | undefined | null,
	level?: number | undefined | null
};
	["Span"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	marks?: Array<string | undefined | null> | undefined | null,
	text?: string | undefined | null
};
	["CrossDatasetReference"]: {
		_key?: string | undefined | null,
	_type?: string | undefined | null,
	_ref?: string | undefined | null,
	_weak?: boolean | undefined | null,
	_dataset?: string | undefined | null,
	_projectId?: string | undefined | null
};
	["IntFilter"]: {
	/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["CrossDatasetReferenceFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	_ref?: ModelTypes["StringFilter"] | undefined | null,
	_weak?: ModelTypes["BooleanFilter"] | undefined | null,
	_dataset?: ModelTypes["StringFilter"] | undefined | null,
	_projectId?: ModelTypes["StringFilter"] | undefined | null
};
	["MeetingDetailsFilter"]: {
	_key?: ModelTypes["StringFilter"] | undefined | null,
	_type?: ModelTypes["StringFilter"] | undefined | null,
	day?: ModelTypes["StringFilter"] | undefined | null,
	time?: ModelTypes["StringFilter"] | undefined | null,
	attendance_type?: ModelTypes["StringFilter"] | undefined | null
};
	["CrossDatasetReferenceSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	_ref?: ModelTypes["SortOrder"] | undefined | null,
	_weak?: ModelTypes["SortOrder"] | undefined | null,
	_dataset?: ModelTypes["SortOrder"] | undefined | null,
	_projectId?: ModelTypes["SortOrder"] | undefined | null
};
	["MeetingDetailsSorting"]: {
	_key?: ModelTypes["SortOrder"] | undefined | null,
	_type?: ModelTypes["SortOrder"] | undefined | null,
	day?: ModelTypes["SortOrder"] | undefined | null,
	time?: ModelTypes["SortOrder"] | undefined | null,
	attendance_type?: ModelTypes["SortOrder"] | undefined | null
};
	["ID"]:any
    }

export type GraphQLTypes = {
    ["RootQuery"]: {
	__typename: "RootQuery",
	SanityImageAsset?: GraphQLTypes["SanityImageAsset"] | undefined | null,
	SanityFileAsset?: GraphQLTypes["SanityFileAsset"] | undefined | null,
	EventRental?: GraphQLTypes["EventRental"] | undefined | null,
	PrayerRequest?: GraphQLTypes["PrayerRequest"] | undefined | null,
	GiftAssessment?: GraphQLTypes["GiftAssessment"] | undefined | null,
	VisitorFeedback?: GraphQLTypes["VisitorFeedback"] | undefined | null,
	MinistryConnection?: GraphQLTypes["MinistryConnection"] | undefined | null,
	AccessibilityRequest?: GraphQLTypes["AccessibilityRequest"] | undefined | null,
	NextGenGuardianInquiry?: GraphQLTypes["NextGenGuardianInquiry"] | undefined | null,
	WeExperienceRegistration?: GraphQLTypes["WeExperienceRegistration"] | undefined | null,
	Contact?: GraphQLTypes["Contact"] | undefined | null,
	Event?: GraphQLTypes["Event"] | undefined | null,
	Leader?: GraphQLTypes["Leader"] | undefined | null,
	DeepDive?: GraphQLTypes["DeepDive"] | undefined | null,
	Ministry?: GraphQLTypes["Ministry"] | undefined | null,
	PromoBanner?: GraphQLTypes["PromoBanner"] | undefined | null,
	Testimonial?: GraphQLTypes["Testimonial"] | undefined | null,
	Resource?: GraphQLTypes["Resource"] | undefined | null,
	Document?: GraphQLTypes["Document"] | undefined | null,
	allSanityImageAsset: Array<GraphQLTypes["SanityImageAsset"]>,
	allSanityFileAsset: Array<GraphQLTypes["SanityFileAsset"]>,
	allEventRental: Array<GraphQLTypes["EventRental"]>,
	allPrayerRequest: Array<GraphQLTypes["PrayerRequest"]>,
	allGiftAssessment: Array<GraphQLTypes["GiftAssessment"]>,
	allVisitorFeedback: Array<GraphQLTypes["VisitorFeedback"]>,
	allMinistryConnection: Array<GraphQLTypes["MinistryConnection"]>,
	allAccessibilityRequest: Array<GraphQLTypes["AccessibilityRequest"]>,
	allNextGenGuardianInquiry: Array<GraphQLTypes["NextGenGuardianInquiry"]>,
	allWeExperienceRegistration: Array<GraphQLTypes["WeExperienceRegistration"]>,
	allContact: Array<GraphQLTypes["Contact"]>,
	allEvent: Array<GraphQLTypes["Event"]>,
	allLeader: Array<GraphQLTypes["Leader"]>,
	allDeepDive: Array<GraphQLTypes["DeepDive"]>,
	allMinistry: Array<GraphQLTypes["Ministry"]>,
	allPromoBanner: Array<GraphQLTypes["PromoBanner"]>,
	allTestimonial: Array<GraphQLTypes["Testimonial"]>,
	allResource: Array<GraphQLTypes["Resource"]>,
	allDocument: Array<GraphQLTypes["Document"]>,
	['...on RootQuery']: Omit<GraphQLTypes["RootQuery"], "...on RootQuery">
};
	["SanityImageAsset"]: {
	__typename: "SanityImageAsset",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	originalFilename?: string | undefined | null,
	label?: string | undefined | null,
	title?: string | undefined | null,
	description?: string | undefined | null,
	altText?: string | undefined | null,
	sha1hash?: string | undefined | null,
	extension?: string | undefined | null,
	mimeType?: string | undefined | null,
	size?: number | undefined | null,
	assetId?: string | undefined | null,
	uploadId?: string | undefined | null,
	path?: string | undefined | null,
	url?: string | undefined | null,
	metadata?: GraphQLTypes["SanityImageMetadata"] | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceData"] | undefined | null,
	['...on SanityImageAsset']: Omit<GraphQLTypes["SanityImageAsset"], "...on SanityImageAsset">
};
	/** A Sanity document */
["Document"]: {
	__typename:"SanityImageAsset" | "SanityFileAsset" | "EventRental" | "Contact" | "PrayerRequest" | "GiftAssessment" | "VisitorFeedback" | "MinistryConnection" | "AccessibilityRequest" | "NextGenGuardianInquiry" | "WeExperienceRegistration" | "Event" | "Ministry" | "Leader" | "Resource" | "DeepDive" | "PromoBanner" | "Testimonial",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null
	['...on SanityImageAsset']: '__union' & GraphQLTypes["SanityImageAsset"];
	['...on SanityFileAsset']: '__union' & GraphQLTypes["SanityFileAsset"];
	['...on EventRental']: '__union' & GraphQLTypes["EventRental"];
	['...on Contact']: '__union' & GraphQLTypes["Contact"];
	['...on PrayerRequest']: '__union' & GraphQLTypes["PrayerRequest"];
	['...on GiftAssessment']: '__union' & GraphQLTypes["GiftAssessment"];
	['...on VisitorFeedback']: '__union' & GraphQLTypes["VisitorFeedback"];
	['...on MinistryConnection']: '__union' & GraphQLTypes["MinistryConnection"];
	['...on AccessibilityRequest']: '__union' & GraphQLTypes["AccessibilityRequest"];
	['...on NextGenGuardianInquiry']: '__union' & GraphQLTypes["NextGenGuardianInquiry"];
	['...on WeExperienceRegistration']: '__union' & GraphQLTypes["WeExperienceRegistration"];
	['...on Event']: '__union' & GraphQLTypes["Event"];
	['...on Ministry']: '__union' & GraphQLTypes["Ministry"];
	['...on Leader']: '__union' & GraphQLTypes["Leader"];
	['...on Resource']: '__union' & GraphQLTypes["Resource"];
	['...on DeepDive']: '__union' & GraphQLTypes["DeepDive"];
	['...on PromoBanner']: '__union' & GraphQLTypes["PromoBanner"];
	['...on Testimonial']: '__union' & GraphQLTypes["Testimonial"];
};
	/** A date-time string at UTC, such as 2007-12-03T10:15:30Z, compliant with the `date-time` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["DateTime"]: "scalar" & { name: "DateTime" };
	["SanityImageMetadata"]: {
	__typename: "SanityImageMetadata",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	location?: GraphQLTypes["Geopoint"] | undefined | null,
	dimensions?: GraphQLTypes["SanityImageDimensions"] | undefined | null,
	palette?: GraphQLTypes["SanityImagePalette"] | undefined | null,
	lqip?: string | undefined | null,
	blurHash?: string | undefined | null,
	hasAlpha?: boolean | undefined | null,
	isOpaque?: boolean | undefined | null,
	['...on SanityImageMetadata']: Omit<GraphQLTypes["SanityImageMetadata"], "...on SanityImageMetadata">
};
	["Geopoint"]: {
	__typename: "Geopoint",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	lat?: number | undefined | null,
	lng?: number | undefined | null,
	alt?: number | undefined | null,
	['...on Geopoint']: Omit<GraphQLTypes["Geopoint"], "...on Geopoint">
};
	["SanityImageDimensions"]: {
	__typename: "SanityImageDimensions",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	height?: number | undefined | null,
	width?: number | undefined | null,
	aspectRatio?: number | undefined | null,
	['...on SanityImageDimensions']: Omit<GraphQLTypes["SanityImageDimensions"], "...on SanityImageDimensions">
};
	["SanityImagePalette"]: {
	__typename: "SanityImagePalette",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	darkMuted?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	lightVibrant?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	darkVibrant?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	vibrant?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	dominant?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	lightMuted?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	muted?: GraphQLTypes["SanityImagePaletteSwatch"] | undefined | null,
	['...on SanityImagePalette']: Omit<GraphQLTypes["SanityImagePalette"], "...on SanityImagePalette">
};
	["SanityImagePaletteSwatch"]: {
	__typename: "SanityImagePaletteSwatch",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	background?: string | undefined | null,
	foreground?: string | undefined | null,
	population?: number | undefined | null,
	title?: string | undefined | null,
	['...on SanityImagePaletteSwatch']: Omit<GraphQLTypes["SanityImagePaletteSwatch"], "...on SanityImagePaletteSwatch">
};
	["SanityAssetSourceData"]: {
	__typename: "SanityAssetSourceData",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	/** A canonical name for the source this asset is originating from */
	name?: string | undefined | null,
	/** The unique ID for the asset within the originating source so you can programatically find back to it */
	id?: string | undefined | null,
	/** A URL to find more information about this asset in the originating source */
	url?: string | undefined | null,
	['...on SanityAssetSourceData']: Omit<GraphQLTypes["SanityAssetSourceData"], "...on SanityAssetSourceData">
};
	["SanityFileAsset"]: {
	__typename: "SanityFileAsset",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	originalFilename?: string | undefined | null,
	label?: string | undefined | null,
	title?: string | undefined | null,
	description?: string | undefined | null,
	altText?: string | undefined | null,
	sha1hash?: string | undefined | null,
	extension?: string | undefined | null,
	mimeType?: string | undefined | null,
	size?: number | undefined | null,
	assetId?: string | undefined | null,
	uploadId?: string | undefined | null,
	path?: string | undefined | null,
	url?: string | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceData"] | undefined | null,
	['...on SanityFileAsset']: Omit<GraphQLTypes["SanityFileAsset"], "...on SanityFileAsset">
};
	["EventRental"]: {
	__typename: "EventRental",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	purpose_for_rental?: string | undefined | null,
	describe_your_event?: string | undefined | null,
	phone?: string | undefined | null,
	email?: string | undefined | null,
	company_name?: string | undefined | null,
	company_phone?: string | undefined | null,
	referred?: string | undefined | null,
	referred_by?: string | undefined | null,
	['...on EventRental']: Omit<GraphQLTypes["EventRental"], "...on EventRental">
};
	["Contact"]: {
	__typename: "Contact",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	first_name?: string | undefined | null,
	last_name?: string | undefined | null,
	phone?: string | undefined | null,
	email?: string | undefined | null,
	['...on Contact']: Omit<GraphQLTypes["Contact"], "...on Contact">
};
	["PrayerRequest"]: {
	__typename: "PrayerRequest",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	request_email_back?: string | undefined | null,
	request?: string | undefined | null,
	['...on PrayerRequest']: Omit<GraphQLTypes["PrayerRequest"], "...on PrayerRequest">
};
	["GiftAssessment"]: {
	__typename: "GiftAssessment",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	dominate_gifts?: string | undefined | null,
	subordinate_gifts?: string | undefined | null,
	ministries_involved_in?: string | undefined | null,
	change_in_ministry?: string | undefined | null,
	lay_or_clergy?: string | undefined | null,
	['...on GiftAssessment']: Omit<GraphQLTypes["GiftAssessment"], "...on GiftAssessment">
};
	["VisitorFeedback"]: {
	__typename: "VisitorFeedback",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	feedback?: string | undefined | null,
	['...on VisitorFeedback']: Omit<GraphQLTypes["VisitorFeedback"], "...on VisitorFeedback">
};
	["MinistryConnection"]: {
	__typename: "MinistryConnection",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	ministry_interests?: Array<string | undefined | null> | undefined | null,
	['...on MinistryConnection']: Omit<GraphQLTypes["MinistryConnection"], "...on MinistryConnection">
};
	["AccessibilityRequest"]: {
	__typename: "AccessibilityRequest",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	page_url?: string | undefined | null,
	description?: string | undefined | null,
	assistance_requested?: string | undefined | null,
	status?: string | undefined | null,
	['...on AccessibilityRequest']: Omit<GraphQLTypes["AccessibilityRequest"], "...on AccessibilityRequest">
};
	["NextGenGuardianInquiry"]: {
	__typename: "NextGenGuardianInquiry",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	questions?: string | undefined | null,
	['...on NextGenGuardianInquiry']: Omit<GraphQLTypes["NextGenGuardianInquiry"], "...on NextGenGuardianInquiry">
};
	["WeExperienceRegistration"]: {
	__typename: "WeExperienceRegistration",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	participants?: Array<GraphQLTypes["Contact"] | undefined | null> | undefined | null,
	childcare_needed?: string | undefined | null,
	attending_children?: Array<string | undefined | null> | undefined | null,
	additional_notes?: string | undefined | null,
	event_name?: string | undefined | null,
	event_date?: GraphQLTypes["DateTime"] | undefined | null,
	event_id?: string | undefined | null,
	['...on WeExperienceRegistration']: Omit<GraphQLTypes["WeExperienceRegistration"], "...on WeExperienceRegistration">
};
	["Event"]: {
	__typename: "Event",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: GraphQLTypes["LocalizedString"] | undefined | null,
	description?: GraphQLTypes["LocalizedText"] | undefined | null,
	start_date_time?: GraphQLTypes["DateTime"] | undefined | null,
	end_date_time?: GraphQLTypes["DateTime"] | undefined | null,
	categories?: Array<string | undefined | null> | undefined | null,
	image?: GraphQLTypes["ImageContent"] | undefined | null,
	location?: GraphQLTypes["Location"] | undefined | null,
	ministry?: GraphQLTypes["Ministry"] | undefined | null,
	organization?: string | undefined | null,
	registration_enabled?: boolean | undefined | null,
	registration_deadline?: GraphQLTypes["DateTime"] | undefined | null,
	cost?: GraphQLTypes["LocalizedString"] | undefined | null,
	link?: GraphQLTypes["Link"] | undefined | null,
	signup_instructions?: GraphQLTypes["LocalizedText"] | undefined | null,
	help_needed?: Array<GraphQLTypes["LocalizedString"] | undefined | null> | undefined | null,
	additional_notes?: GraphQLTypes["LocalizedText"] | undefined | null,
	['...on Event']: Omit<GraphQLTypes["Event"], "...on Event">
};
	["LocalizedString"]: {
	__typename: "LocalizedString",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	en?: string | undefined | null,
	es?: string | undefined | null,
	['...on LocalizedString']: Omit<GraphQLTypes["LocalizedString"], "...on LocalizedString">
};
	["LocalizedText"]: {
	__typename: "LocalizedText",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	en?: string | undefined | null,
	es?: string | undefined | null,
	['...on LocalizedText']: Omit<GraphQLTypes["LocalizedText"], "...on LocalizedText">
};
	["ImageContent"]: {
	__typename: "ImageContent",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	src?: GraphQLTypes["Image"] | undefined | null,
	alt?: GraphQLTypes["LocalizedString"] | undefined | null,
	['...on ImageContent']: Omit<GraphQLTypes["ImageContent"], "...on ImageContent">
};
	["Image"]: {
	__typename: "Image",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	asset?: GraphQLTypes["SanityImageAsset"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReference"] | undefined | null,
	hotspot?: GraphQLTypes["SanityImageHotspot"] | undefined | null,
	crop?: GraphQLTypes["SanityImageCrop"] | undefined | null,
	['...on Image']: Omit<GraphQLTypes["Image"], "...on Image">
};
	["GlobalDocumentReference"]: {
	__typename: "GlobalDocumentReference",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	_ref?: string | undefined | null,
	_weak?: boolean | undefined | null,
	['...on GlobalDocumentReference']: Omit<GraphQLTypes["GlobalDocumentReference"], "...on GlobalDocumentReference">
};
	["SanityImageHotspot"]: {
	__typename: "SanityImageHotspot",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	x?: number | undefined | null,
	y?: number | undefined | null,
	height?: number | undefined | null,
	width?: number | undefined | null,
	['...on SanityImageHotspot']: Omit<GraphQLTypes["SanityImageHotspot"], "...on SanityImageHotspot">
};
	["SanityImageCrop"]: {
	__typename: "SanityImageCrop",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	top?: number | undefined | null,
	bottom?: number | undefined | null,
	left?: number | undefined | null,
	right?: number | undefined | null,
	['...on SanityImageCrop']: Omit<GraphQLTypes["SanityImageCrop"], "...on SanityImageCrop">
};
	["Location"]: {
	__typename: "Location",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	name?: string | undefined | null,
	address?: string | undefined | null,
	city?: string | undefined | null,
	state?: string | undefined | null,
	zip?: string | undefined | null,
	/** e.g., "Room 204", "Fellowship Hall", "Building B, 2nd floor" */
	sublocation?: string | undefined | null,
	['...on Location']: Omit<GraphQLTypes["Location"], "...on Location">
};
	["Ministry"]: {
	__typename: "Ministry",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: GraphQLTypes["LocalizedString"] | undefined | null,
	slug?: GraphQLTypes["Slug"] | undefined | null,
	scripture?: GraphQLTypes["Scripture"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableText"] | undefined | null,
	coordinators?: Array<GraphQLTypes["Leader"] | undefined | null> | undefined | null,
	coach?: GraphQLTypes["Leader"] | undefined | null,
	image?: GraphQLTypes["ImageContent"] | undefined | null,
	resources?: Array<GraphQLTypes["Resource"] | undefined | null> | undefined | null,
	['...on Ministry']: Omit<GraphQLTypes["Ministry"], "...on Ministry">
};
	["Slug"]: {
	__typename: "Slug",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	current?: string | undefined | null,
	source?: string | undefined | null,
	['...on Slug']: Omit<GraphQLTypes["Slug"], "...on Slug">
};
	["Scripture"]: {
	__typename: "Scripture",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	passage?: GraphQLTypes["LocalizedText"] | undefined | null,
	verse?: GraphQLTypes["LocalizedString"] | undefined | null,
	['...on Scripture']: Omit<GraphQLTypes["Scripture"], "...on Scripture">
};
	["LocalizedPortableText"]: {
	__typename: "LocalizedPortableText",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	enRaw?: GraphQLTypes["JSON"] | undefined | null,
	esRaw?: GraphQLTypes["JSON"] | undefined | null,
	['...on LocalizedPortableText']: Omit<GraphQLTypes["LocalizedPortableText"], "...on LocalizedPortableText">
};
	/** The `JSON` scalar type represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
["JSON"]: "scalar" & { name: "JSON" };
	["Leader"]: {
	__typename: "Leader",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	position?: GraphQLTypes["LocalizedString"] | undefined | null,
	category?: string | undefined | null,
	description?: GraphQLTypes["LocalizedText"] | undefined | null,
	image?: GraphQLTypes["Image"] | undefined | null,
	video?: GraphQLTypes["File"] | undefined | null,
	['...on Leader']: Omit<GraphQLTypes["Leader"], "...on Leader">
};
	["File"]: {
	__typename: "File",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	asset?: GraphQLTypes["SanityFileAsset"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReference"] | undefined | null,
	['...on File']: Omit<GraphQLTypes["File"], "...on File">
};
	["Resource"]: {
	__typename: "Resource",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	title?: GraphQLTypes["LocalizedString"] | undefined | null,
	type?: string | undefined | null,
	description?: GraphQLTypes["LocalizedText"] | undefined | null,
	category?: string | undefined | null,
	file?: GraphQLTypes["File"] | undefined | null,
	url?: string | undefined | null,
	email?: string | undefined | null,
	phone?: string | undefined | null,
	address?: GraphQLTypes["Location"] | undefined | null,
	/** Toggle to hide the resource from the website without deleting it. */
	is_active?: boolean | undefined | null,
	['...on Resource']: Omit<GraphQLTypes["Resource"], "...on Resource">
};
	["Link"]: {
	__typename: "Link",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	label?: GraphQLTypes["LocalizedString"] | undefined | null,
	type?: string | undefined | null,
	page?: string | undefined | null,
	/** Example: https://example.com */
	url?: string | undefined | null,
	email?: string | undefined | null,
	phone?: string | undefined | null,
	new_tab?: boolean | undefined | null,
	['...on Link']: Omit<GraphQLTypes["Link"], "...on Link">
};
	["DeepDive"]: {
	__typename: "DeepDive",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	name?: GraphQLTypes["LocalizedString"] | undefined | null,
	slug?: GraphQLTypes["Slug"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableText"] | undefined | null,
	instructors?: Array<GraphQLTypes["Leader"] | undefined | null> | undefined | null,
	image?: GraphQLTypes["ImageContent"] | undefined | null,
	start_date?: GraphQLTypes["Date"] | undefined | null,
	end_date?: GraphQLTypes["Date"] | undefined | null,
	required_materials?: Array<GraphQLTypes["LocalizedString"] | undefined | null> | undefined | null,
	meeting_details?: Array<GraphQLTypes["MeetingDetails"] | undefined | null> | undefined | null,
	/** Is this course actively accepting new Students? */
	accepting_new_students?: boolean | undefined | null,
	['...on DeepDive']: Omit<GraphQLTypes["DeepDive"], "...on DeepDive">
};
	/** A date string, such as 2007-12-03, compliant with the `full-date` format outlined in section 5.6 of the RFC 3339 profile of the ISO 8601 standard for representation of dates and times using the Gregorian calendar. */
["Date"]: "scalar" & { name: "Date" };
	["MeetingDetails"]: {
	__typename: "MeetingDetails",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	day?: string | undefined | null,
	/** Example: 7:00 PM */
	time?: string | undefined | null,
	attendance_type?: string | undefined | null,
	['...on MeetingDetails']: Omit<GraphQLTypes["MeetingDetails"], "...on MeetingDetails">
};
	["PromoBanner"]: {
	__typename: "PromoBanner",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	header?: GraphQLTypes["LocalizedString"] | undefined | null,
	title?: GraphQLTypes["LocalizedString"] | undefined | null,
	description?: GraphQLTypes["LocalizedText"] | undefined | null,
	link?: GraphQLTypes["Link"] | undefined | null,
	image?: GraphQLTypes["ImageContent"] | undefined | null,
	video?: GraphQLTypes["File"] | undefined | null,
	['...on PromoBanner']: Omit<GraphQLTypes["PromoBanner"], "...on PromoBanner">
};
	["Testimonial"]: {
	__typename: "Testimonial",
	/** Document ID */
	_id?: GraphQLTypes["ID"] | undefined | null,
	/** Document type */
	_type?: string | undefined | null,
	/** Date the document was created */
	_createdAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Date the document was last modified */
	_updatedAt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Current document revision */
	_rev?: string | undefined | null,
	_key?: string | undefined | null,
	contact?: GraphQLTypes["Contact"] | undefined | null,
	/** Select a position this person belongs to. */
	position?: string | undefined | null,
	main_point?: GraphQLTypes["LocalizedText"] | undefined | null,
	statement?: GraphQLTypes["LocalizedText"] | undefined | null,
	image?: GraphQLTypes["Image"] | undefined | null,
	['...on Testimonial']: Omit<GraphQLTypes["Testimonial"], "...on Testimonial">
};
	["SanityImageAssetFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	originalFilename?: GraphQLTypes["StringFilter"] | undefined | null,
	label?: GraphQLTypes["StringFilter"] | undefined | null,
	title?: GraphQLTypes["StringFilter"] | undefined | null,
	description?: GraphQLTypes["StringFilter"] | undefined | null,
	altText?: GraphQLTypes["StringFilter"] | undefined | null,
	sha1hash?: GraphQLTypes["StringFilter"] | undefined | null,
	extension?: GraphQLTypes["StringFilter"] | undefined | null,
	mimeType?: GraphQLTypes["StringFilter"] | undefined | null,
	size?: GraphQLTypes["FloatFilter"] | undefined | null,
	assetId?: GraphQLTypes["StringFilter"] | undefined | null,
	uploadId?: GraphQLTypes["StringFilter"] | undefined | null,
	path?: GraphQLTypes["StringFilter"] | undefined | null,
	url?: GraphQLTypes["StringFilter"] | undefined | null,
	metadata?: GraphQLTypes["SanityImageMetadataFilter"] | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["Sanity_DocumentFilter"]: {
		/** All documents referencing the given document ID. */
	references?: GraphQLTypes["ID"] | undefined | null,
	/** All documents that are drafts. */
	is_draft?: boolean | undefined | null
};
	["IDFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: GraphQLTypes["ID"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: GraphQLTypes["ID"] | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: GraphQLTypes["ID"] | undefined | null,
	in?: Array<GraphQLTypes["ID"]> | undefined | null,
	nin?: Array<GraphQLTypes["ID"]> | undefined | null
};
	["StringFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: string | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: string | undefined | null,
	/** Checks if the value matches the given word/words. */
	matches?: string | undefined | null,
	in?: Array<string> | undefined | null,
	nin?: Array<string> | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DatetimeFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: GraphQLTypes["DateTime"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["FloatFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityImageMetadataFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	location?: GraphQLTypes["GeopointFilter"] | undefined | null,
	dimensions?: GraphQLTypes["SanityImageDimensionsFilter"] | undefined | null,
	palette?: GraphQLTypes["SanityImagePaletteFilter"] | undefined | null,
	lqip?: GraphQLTypes["StringFilter"] | undefined | null,
	blurHash?: GraphQLTypes["StringFilter"] | undefined | null,
	hasAlpha?: GraphQLTypes["BooleanFilter"] | undefined | null,
	isOpaque?: GraphQLTypes["BooleanFilter"] | undefined | null
};
	["GeopointFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	lat?: GraphQLTypes["FloatFilter"] | undefined | null,
	lng?: GraphQLTypes["FloatFilter"] | undefined | null,
	alt?: GraphQLTypes["FloatFilter"] | undefined | null
};
	["SanityImageDimensionsFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	height?: GraphQLTypes["FloatFilter"] | undefined | null,
	width?: GraphQLTypes["FloatFilter"] | undefined | null,
	aspectRatio?: GraphQLTypes["FloatFilter"] | undefined | null
};
	["SanityImagePaletteFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	darkMuted?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightVibrant?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	darkVibrant?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	vibrant?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	dominant?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	lightMuted?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null,
	muted?: GraphQLTypes["SanityImagePaletteSwatchFilter"] | undefined | null
};
	["SanityImagePaletteSwatchFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	background?: GraphQLTypes["StringFilter"] | undefined | null,
	foreground?: GraphQLTypes["StringFilter"] | undefined | null,
	population?: GraphQLTypes["FloatFilter"] | undefined | null,
	title?: GraphQLTypes["StringFilter"] | undefined | null
};
	["BooleanFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: boolean | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: boolean | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["SanityAssetSourceDataFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	name?: GraphQLTypes["StringFilter"] | undefined | null,
	id?: GraphQLTypes["StringFilter"] | undefined | null,
	url?: GraphQLTypes["StringFilter"] | undefined | null
};
	["SanityImageAssetSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	originalFilename?: GraphQLTypes["SortOrder"] | undefined | null,
	label?: GraphQLTypes["SortOrder"] | undefined | null,
	title?: GraphQLTypes["SortOrder"] | undefined | null,
	description?: GraphQLTypes["SortOrder"] | undefined | null,
	altText?: GraphQLTypes["SortOrder"] | undefined | null,
	sha1hash?: GraphQLTypes["SortOrder"] | undefined | null,
	extension?: GraphQLTypes["SortOrder"] | undefined | null,
	mimeType?: GraphQLTypes["SortOrder"] | undefined | null,
	size?: GraphQLTypes["SortOrder"] | undefined | null,
	assetId?: GraphQLTypes["SortOrder"] | undefined | null,
	uploadId?: GraphQLTypes["SortOrder"] | undefined | null,
	path?: GraphQLTypes["SortOrder"] | undefined | null,
	url?: GraphQLTypes["SortOrder"] | undefined | null,
	metadata?: GraphQLTypes["SanityImageMetadataSorting"] | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["SortOrder"]: SortOrder;
	["SanityImageMetadataSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	location?: GraphQLTypes["GeopointSorting"] | undefined | null,
	dimensions?: GraphQLTypes["SanityImageDimensionsSorting"] | undefined | null,
	palette?: GraphQLTypes["SanityImagePaletteSorting"] | undefined | null,
	lqip?: GraphQLTypes["SortOrder"] | undefined | null,
	blurHash?: GraphQLTypes["SortOrder"] | undefined | null,
	hasAlpha?: GraphQLTypes["SortOrder"] | undefined | null,
	isOpaque?: GraphQLTypes["SortOrder"] | undefined | null
};
	["GeopointSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	lat?: GraphQLTypes["SortOrder"] | undefined | null,
	lng?: GraphQLTypes["SortOrder"] | undefined | null,
	alt?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityImageDimensionsSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	height?: GraphQLTypes["SortOrder"] | undefined | null,
	width?: GraphQLTypes["SortOrder"] | undefined | null,
	aspectRatio?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityImagePaletteSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	darkMuted?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightVibrant?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	darkVibrant?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	vibrant?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	dominant?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	lightMuted?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null,
	muted?: GraphQLTypes["SanityImagePaletteSwatchSorting"] | undefined | null
};
	["SanityImagePaletteSwatchSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	background?: GraphQLTypes["SortOrder"] | undefined | null,
	foreground?: GraphQLTypes["SortOrder"] | undefined | null,
	population?: GraphQLTypes["SortOrder"] | undefined | null,
	title?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityAssetSourceDataSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	name?: GraphQLTypes["SortOrder"] | undefined | null,
	id?: GraphQLTypes["SortOrder"] | undefined | null,
	url?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityFileAssetFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	originalFilename?: GraphQLTypes["StringFilter"] | undefined | null,
	label?: GraphQLTypes["StringFilter"] | undefined | null,
	title?: GraphQLTypes["StringFilter"] | undefined | null,
	description?: GraphQLTypes["StringFilter"] | undefined | null,
	altText?: GraphQLTypes["StringFilter"] | undefined | null,
	sha1hash?: GraphQLTypes["StringFilter"] | undefined | null,
	extension?: GraphQLTypes["StringFilter"] | undefined | null,
	mimeType?: GraphQLTypes["StringFilter"] | undefined | null,
	size?: GraphQLTypes["FloatFilter"] | undefined | null,
	assetId?: GraphQLTypes["StringFilter"] | undefined | null,
	uploadId?: GraphQLTypes["StringFilter"] | undefined | null,
	path?: GraphQLTypes["StringFilter"] | undefined | null,
	url?: GraphQLTypes["StringFilter"] | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceDataFilter"] | undefined | null
};
	["SanityFileAssetSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	originalFilename?: GraphQLTypes["SortOrder"] | undefined | null,
	label?: GraphQLTypes["SortOrder"] | undefined | null,
	title?: GraphQLTypes["SortOrder"] | undefined | null,
	description?: GraphQLTypes["SortOrder"] | undefined | null,
	altText?: GraphQLTypes["SortOrder"] | undefined | null,
	sha1hash?: GraphQLTypes["SortOrder"] | undefined | null,
	extension?: GraphQLTypes["SortOrder"] | undefined | null,
	mimeType?: GraphQLTypes["SortOrder"] | undefined | null,
	size?: GraphQLTypes["SortOrder"] | undefined | null,
	assetId?: GraphQLTypes["SortOrder"] | undefined | null,
	uploadId?: GraphQLTypes["SortOrder"] | undefined | null,
	path?: GraphQLTypes["SortOrder"] | undefined | null,
	url?: GraphQLTypes["SortOrder"] | undefined | null,
	source?: GraphQLTypes["SanityAssetSourceDataSorting"] | undefined | null
};
	["EventRentalFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	purpose_for_rental?: GraphQLTypes["StringFilter"] | undefined | null,
	describe_your_event?: GraphQLTypes["StringFilter"] | undefined | null,
	phone?: GraphQLTypes["StringFilter"] | undefined | null,
	email?: GraphQLTypes["StringFilter"] | undefined | null,
	company_name?: GraphQLTypes["StringFilter"] | undefined | null,
	company_phone?: GraphQLTypes["StringFilter"] | undefined | null,
	referred?: GraphQLTypes["StringFilter"] | undefined | null,
	referred_by?: GraphQLTypes["StringFilter"] | undefined | null
};
	["ContactFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	first_name?: GraphQLTypes["StringFilter"] | undefined | null,
	last_name?: GraphQLTypes["StringFilter"] | undefined | null,
	phone?: GraphQLTypes["StringFilter"] | undefined | null,
	email?: GraphQLTypes["StringFilter"] | undefined | null
};
	["EventRentalSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	purpose_for_rental?: GraphQLTypes["SortOrder"] | undefined | null,
	describe_your_event?: GraphQLTypes["SortOrder"] | undefined | null,
	phone?: GraphQLTypes["SortOrder"] | undefined | null,
	email?: GraphQLTypes["SortOrder"] | undefined | null,
	company_name?: GraphQLTypes["SortOrder"] | undefined | null,
	company_phone?: GraphQLTypes["SortOrder"] | undefined | null,
	referred?: GraphQLTypes["SortOrder"] | undefined | null,
	referred_by?: GraphQLTypes["SortOrder"] | undefined | null
};
	["PrayerRequestFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	request_email_back?: GraphQLTypes["StringFilter"] | undefined | null,
	request?: GraphQLTypes["StringFilter"] | undefined | null
};
	["PrayerRequestSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	request_email_back?: GraphQLTypes["SortOrder"] | undefined | null,
	request?: GraphQLTypes["SortOrder"] | undefined | null
};
	["GiftAssessmentFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	dominate_gifts?: GraphQLTypes["StringFilter"] | undefined | null,
	subordinate_gifts?: GraphQLTypes["StringFilter"] | undefined | null,
	ministries_involved_in?: GraphQLTypes["StringFilter"] | undefined | null,
	change_in_ministry?: GraphQLTypes["StringFilter"] | undefined | null,
	lay_or_clergy?: GraphQLTypes["StringFilter"] | undefined | null
};
	["GiftAssessmentSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	dominate_gifts?: GraphQLTypes["SortOrder"] | undefined | null,
	subordinate_gifts?: GraphQLTypes["SortOrder"] | undefined | null,
	ministries_involved_in?: GraphQLTypes["SortOrder"] | undefined | null,
	change_in_ministry?: GraphQLTypes["SortOrder"] | undefined | null,
	lay_or_clergy?: GraphQLTypes["SortOrder"] | undefined | null
};
	["VisitorFeedbackFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	feedback?: GraphQLTypes["StringFilter"] | undefined | null
};
	["VisitorFeedbackSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	feedback?: GraphQLTypes["SortOrder"] | undefined | null
};
	["MinistryConnectionFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null
};
	["MinistryConnectionSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null
};
	["AccessibilityRequestFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	page_url?: GraphQLTypes["StringFilter"] | undefined | null,
	description?: GraphQLTypes["StringFilter"] | undefined | null,
	assistance_requested?: GraphQLTypes["StringFilter"] | undefined | null,
	status?: GraphQLTypes["StringFilter"] | undefined | null
};
	["AccessibilityRequestSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	page_url?: GraphQLTypes["SortOrder"] | undefined | null,
	description?: GraphQLTypes["SortOrder"] | undefined | null,
	assistance_requested?: GraphQLTypes["SortOrder"] | undefined | null,
	status?: GraphQLTypes["SortOrder"] | undefined | null
};
	["NextGenGuardianInquiryFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	questions?: GraphQLTypes["StringFilter"] | undefined | null
};
	["NextGenGuardianInquirySorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	questions?: GraphQLTypes["SortOrder"] | undefined | null
};
	["WeExperienceRegistrationFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	childcare_needed?: GraphQLTypes["StringFilter"] | undefined | null,
	additional_notes?: GraphQLTypes["StringFilter"] | undefined | null,
	event_name?: GraphQLTypes["StringFilter"] | undefined | null,
	event_date?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	event_id?: GraphQLTypes["StringFilter"] | undefined | null
};
	["WeExperienceRegistrationSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	childcare_needed?: GraphQLTypes["SortOrder"] | undefined | null,
	additional_notes?: GraphQLTypes["SortOrder"] | undefined | null,
	event_name?: GraphQLTypes["SortOrder"] | undefined | null,
	event_date?: GraphQLTypes["SortOrder"] | undefined | null,
	event_id?: GraphQLTypes["SortOrder"] | undefined | null
};
	["ContactSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	first_name?: GraphQLTypes["SortOrder"] | undefined | null,
	last_name?: GraphQLTypes["SortOrder"] | undefined | null,
	phone?: GraphQLTypes["SortOrder"] | undefined | null,
	email?: GraphQLTypes["SortOrder"] | undefined | null
};
	["EventFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	start_date_time?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	end_date_time?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	image?: GraphQLTypes["ImageContentFilter"] | undefined | null,
	location?: GraphQLTypes["LocationFilter"] | undefined | null,
	ministry?: GraphQLTypes["MinistryFilter"] | undefined | null,
	organization?: GraphQLTypes["StringFilter"] | undefined | null,
	registration_enabled?: GraphQLTypes["BooleanFilter"] | undefined | null,
	registration_deadline?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	cost?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	link?: GraphQLTypes["LinkFilter"] | undefined | null,
	signup_instructions?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	additional_notes?: GraphQLTypes["LocalizedTextFilter"] | undefined | null
};
	["LocalizedStringFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	en?: GraphQLTypes["StringFilter"] | undefined | null,
	es?: GraphQLTypes["StringFilter"] | undefined | null
};
	["LocalizedTextFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	en?: GraphQLTypes["StringFilter"] | undefined | null,
	es?: GraphQLTypes["StringFilter"] | undefined | null
};
	["ImageContentFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	src?: GraphQLTypes["ImageFilter"] | undefined | null,
	alt?: GraphQLTypes["LocalizedStringFilter"] | undefined | null
};
	["ImageFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	asset?: GraphQLTypes["SanityImageAssetFilter"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReferenceFilter"] | undefined | null,
	hotspot?: GraphQLTypes["SanityImageHotspotFilter"] | undefined | null,
	crop?: GraphQLTypes["SanityImageCropFilter"] | undefined | null
};
	["GlobalDocumentReferenceFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_ref?: GraphQLTypes["StringFilter"] | undefined | null,
	_weak?: GraphQLTypes["BooleanFilter"] | undefined | null
};
	["SanityImageHotspotFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	x?: GraphQLTypes["FloatFilter"] | undefined | null,
	y?: GraphQLTypes["FloatFilter"] | undefined | null,
	height?: GraphQLTypes["FloatFilter"] | undefined | null,
	width?: GraphQLTypes["FloatFilter"] | undefined | null
};
	["SanityImageCropFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	top?: GraphQLTypes["FloatFilter"] | undefined | null,
	bottom?: GraphQLTypes["FloatFilter"] | undefined | null,
	left?: GraphQLTypes["FloatFilter"] | undefined | null,
	right?: GraphQLTypes["FloatFilter"] | undefined | null
};
	["LocationFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	name?: GraphQLTypes["StringFilter"] | undefined | null,
	address?: GraphQLTypes["StringFilter"] | undefined | null,
	city?: GraphQLTypes["StringFilter"] | undefined | null,
	state?: GraphQLTypes["StringFilter"] | undefined | null,
	zip?: GraphQLTypes["StringFilter"] | undefined | null,
	sublocation?: GraphQLTypes["StringFilter"] | undefined | null
};
	["MinistryFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	slug?: GraphQLTypes["SlugFilter"] | undefined | null,
	scripture?: GraphQLTypes["ScriptureFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableTextFilter"] | undefined | null,
	coach?: GraphQLTypes["LeaderFilter"] | undefined | null,
	image?: GraphQLTypes["ImageContentFilter"] | undefined | null
};
	["SlugFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	current?: GraphQLTypes["StringFilter"] | undefined | null,
	source?: GraphQLTypes["StringFilter"] | undefined | null
};
	["ScriptureFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	passage?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	verse?: GraphQLTypes["LocalizedStringFilter"] | undefined | null
};
	["LocalizedPortableTextFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null
};
	["LeaderFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	position?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	category?: GraphQLTypes["StringFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	image?: GraphQLTypes["ImageFilter"] | undefined | null,
	video?: GraphQLTypes["FileFilter"] | undefined | null
};
	["FileFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	asset?: GraphQLTypes["SanityFileAssetFilter"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReferenceFilter"] | undefined | null
};
	["LinkFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	label?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	type?: GraphQLTypes["StringFilter"] | undefined | null,
	page?: GraphQLTypes["StringFilter"] | undefined | null,
	url?: GraphQLTypes["StringFilter"] | undefined | null,
	email?: GraphQLTypes["StringFilter"] | undefined | null,
	phone?: GraphQLTypes["StringFilter"] | undefined | null,
	new_tab?: GraphQLTypes["BooleanFilter"] | undefined | null
};
	["EventSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	start_date_time?: GraphQLTypes["SortOrder"] | undefined | null,
	end_date_time?: GraphQLTypes["SortOrder"] | undefined | null,
	image?: GraphQLTypes["ImageContentSorting"] | undefined | null,
	location?: GraphQLTypes["LocationSorting"] | undefined | null,
	organization?: GraphQLTypes["SortOrder"] | undefined | null,
	registration_enabled?: GraphQLTypes["SortOrder"] | undefined | null,
	registration_deadline?: GraphQLTypes["SortOrder"] | undefined | null,
	cost?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	link?: GraphQLTypes["LinkSorting"] | undefined | null,
	signup_instructions?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	additional_notes?: GraphQLTypes["LocalizedTextSorting"] | undefined | null
};
	["LocalizedStringSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	en?: GraphQLTypes["SortOrder"] | undefined | null,
	es?: GraphQLTypes["SortOrder"] | undefined | null
};
	["LocalizedTextSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	en?: GraphQLTypes["SortOrder"] | undefined | null,
	es?: GraphQLTypes["SortOrder"] | undefined | null
};
	["ImageContentSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	src?: GraphQLTypes["ImageSorting"] | undefined | null,
	alt?: GraphQLTypes["LocalizedStringSorting"] | undefined | null
};
	["ImageSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReferenceSorting"] | undefined | null,
	hotspot?: GraphQLTypes["SanityImageHotspotSorting"] | undefined | null,
	crop?: GraphQLTypes["SanityImageCropSorting"] | undefined | null
};
	["GlobalDocumentReferenceSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_ref?: GraphQLTypes["SortOrder"] | undefined | null,
	_weak?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityImageHotspotSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	x?: GraphQLTypes["SortOrder"] | undefined | null,
	y?: GraphQLTypes["SortOrder"] | undefined | null,
	height?: GraphQLTypes["SortOrder"] | undefined | null,
	width?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SanityImageCropSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	top?: GraphQLTypes["SortOrder"] | undefined | null,
	bottom?: GraphQLTypes["SortOrder"] | undefined | null,
	left?: GraphQLTypes["SortOrder"] | undefined | null,
	right?: GraphQLTypes["SortOrder"] | undefined | null
};
	["LocationSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	name?: GraphQLTypes["SortOrder"] | undefined | null,
	address?: GraphQLTypes["SortOrder"] | undefined | null,
	city?: GraphQLTypes["SortOrder"] | undefined | null,
	state?: GraphQLTypes["SortOrder"] | undefined | null,
	zip?: GraphQLTypes["SortOrder"] | undefined | null,
	sublocation?: GraphQLTypes["SortOrder"] | undefined | null
};
	["LinkSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	label?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	type?: GraphQLTypes["SortOrder"] | undefined | null,
	page?: GraphQLTypes["SortOrder"] | undefined | null,
	url?: GraphQLTypes["SortOrder"] | undefined | null,
	email?: GraphQLTypes["SortOrder"] | undefined | null,
	phone?: GraphQLTypes["SortOrder"] | undefined | null,
	new_tab?: GraphQLTypes["SortOrder"] | undefined | null
};
	["LeaderSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	position?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	category?: GraphQLTypes["SortOrder"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	image?: GraphQLTypes["ImageSorting"] | undefined | null,
	video?: GraphQLTypes["FileSorting"] | undefined | null
};
	["FileSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	media?: GraphQLTypes["GlobalDocumentReferenceSorting"] | undefined | null
};
	["DeepDiveFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	slug?: GraphQLTypes["SlugFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableTextFilter"] | undefined | null,
	image?: GraphQLTypes["ImageContentFilter"] | undefined | null,
	start_date?: GraphQLTypes["DateFilter"] | undefined | null,
	end_date?: GraphQLTypes["DateFilter"] | undefined | null,
	accepting_new_students?: GraphQLTypes["BooleanFilter"] | undefined | null
};
	["DateFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: GraphQLTypes["Date"] | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["DeepDiveSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	slug?: GraphQLTypes["SlugSorting"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: GraphQLTypes["ImageContentSorting"] | undefined | null,
	start_date?: GraphQLTypes["SortOrder"] | undefined | null,
	end_date?: GraphQLTypes["SortOrder"] | undefined | null,
	accepting_new_students?: GraphQLTypes["SortOrder"] | undefined | null
};
	["SlugSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	current?: GraphQLTypes["SortOrder"] | undefined | null,
	source?: GraphQLTypes["SortOrder"] | undefined | null
};
	["LocalizedPortableTextSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null
};
	["MinistrySorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	name?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	slug?: GraphQLTypes["SlugSorting"] | undefined | null,
	scripture?: GraphQLTypes["ScriptureSorting"] | undefined | null,
	description?: GraphQLTypes["LocalizedPortableTextSorting"] | undefined | null,
	image?: GraphQLTypes["ImageContentSorting"] | undefined | null
};
	["ScriptureSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	passage?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	verse?: GraphQLTypes["LocalizedStringSorting"] | undefined | null
};
	["PromoBannerFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	header?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	title?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	link?: GraphQLTypes["LinkFilter"] | undefined | null,
	image?: GraphQLTypes["ImageContentFilter"] | undefined | null,
	video?: GraphQLTypes["FileFilter"] | undefined | null
};
	["PromoBannerSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	header?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	title?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	link?: GraphQLTypes["LinkSorting"] | undefined | null,
	image?: GraphQLTypes["ImageContentSorting"] | undefined | null,
	video?: GraphQLTypes["FileSorting"] | undefined | null
};
	["TestimonialFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	contact?: GraphQLTypes["ContactFilter"] | undefined | null,
	position?: GraphQLTypes["StringFilter"] | undefined | null,
	main_point?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	statement?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	image?: GraphQLTypes["ImageFilter"] | undefined | null
};
	["TestimonialSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	position?: GraphQLTypes["SortOrder"] | undefined | null,
	main_point?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	statement?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	image?: GraphQLTypes["ImageSorting"] | undefined | null
};
	["ResourceFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null,
	_key?: GraphQLTypes["StringFilter"] | undefined | null,
	title?: GraphQLTypes["LocalizedStringFilter"] | undefined | null,
	type?: GraphQLTypes["StringFilter"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextFilter"] | undefined | null,
	category?: GraphQLTypes["StringFilter"] | undefined | null,
	file?: GraphQLTypes["FileFilter"] | undefined | null,
	url?: GraphQLTypes["StringFilter"] | undefined | null,
	email?: GraphQLTypes["StringFilter"] | undefined | null,
	phone?: GraphQLTypes["StringFilter"] | undefined | null,
	address?: GraphQLTypes["LocationFilter"] | undefined | null,
	is_active?: GraphQLTypes["BooleanFilter"] | undefined | null
};
	["ResourceSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null,
	_key?: GraphQLTypes["SortOrder"] | undefined | null,
	title?: GraphQLTypes["LocalizedStringSorting"] | undefined | null,
	type?: GraphQLTypes["SortOrder"] | undefined | null,
	description?: GraphQLTypes["LocalizedTextSorting"] | undefined | null,
	category?: GraphQLTypes["SortOrder"] | undefined | null,
	file?: GraphQLTypes["FileSorting"] | undefined | null,
	url?: GraphQLTypes["SortOrder"] | undefined | null,
	email?: GraphQLTypes["SortOrder"] | undefined | null,
	phone?: GraphQLTypes["SortOrder"] | undefined | null,
	address?: GraphQLTypes["LocationSorting"] | undefined | null,
	is_active?: GraphQLTypes["SortOrder"] | undefined | null
};
	["DocumentFilter"]: {
		/** Apply filters on document level */
	_?: GraphQLTypes["Sanity_DocumentFilter"] | undefined | null,
	_id?: GraphQLTypes["IDFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_createdAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_updatedAt?: GraphQLTypes["DatetimeFilter"] | undefined | null,
	_rev?: GraphQLTypes["StringFilter"] | undefined | null
};
	["DocumentSorting"]: {
		_id?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_createdAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_updatedAt?: GraphQLTypes["SortOrder"] | undefined | null,
	_rev?: GraphQLTypes["SortOrder"] | undefined | null
};
	["Block"]: {
	__typename: "Block",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	children?: Array<GraphQLTypes["Span"] | undefined | null> | undefined | null,
	style?: string | undefined | null,
	listItem?: string | undefined | null,
	level?: number | undefined | null,
	['...on Block']: Omit<GraphQLTypes["Block"], "...on Block">
};
	["Span"]: {
	__typename: "Span",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	marks?: Array<string | undefined | null> | undefined | null,
	text?: string | undefined | null,
	['...on Span']: Omit<GraphQLTypes["Span"], "...on Span">
};
	["CrossDatasetReference"]: {
	__typename: "CrossDatasetReference",
	_key?: string | undefined | null,
	_type?: string | undefined | null,
	_ref?: string | undefined | null,
	_weak?: boolean | undefined | null,
	_dataset?: string | undefined | null,
	_projectId?: string | undefined | null,
	['...on CrossDatasetReference']: Omit<GraphQLTypes["CrossDatasetReference"], "...on CrossDatasetReference">
};
	["IntFilter"]: {
		/** Checks if the value is equal to the given input. */
	eq?: number | undefined | null,
	/** Checks if the value is not equal to the given input. */
	neq?: number | undefined | null,
	/** Checks if the value is greater than the given input. */
	gt?: number | undefined | null,
	/** Checks if the value is greater than or equal to the given input. */
	gte?: number | undefined | null,
	/** Checks if the value is lesser than the given input. */
	lt?: number | undefined | null,
	/** Checks if the value is lesser than or equal to the given input. */
	lte?: number | undefined | null,
	/** Checks if the value is defined. */
	is_defined?: boolean | undefined | null
};
	["CrossDatasetReferenceFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	_ref?: GraphQLTypes["StringFilter"] | undefined | null,
	_weak?: GraphQLTypes["BooleanFilter"] | undefined | null,
	_dataset?: GraphQLTypes["StringFilter"] | undefined | null,
	_projectId?: GraphQLTypes["StringFilter"] | undefined | null
};
	["MeetingDetailsFilter"]: {
		_key?: GraphQLTypes["StringFilter"] | undefined | null,
	_type?: GraphQLTypes["StringFilter"] | undefined | null,
	day?: GraphQLTypes["StringFilter"] | undefined | null,
	time?: GraphQLTypes["StringFilter"] | undefined | null,
	attendance_type?: GraphQLTypes["StringFilter"] | undefined | null
};
	["CrossDatasetReferenceSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	_ref?: GraphQLTypes["SortOrder"] | undefined | null,
	_weak?: GraphQLTypes["SortOrder"] | undefined | null,
	_dataset?: GraphQLTypes["SortOrder"] | undefined | null,
	_projectId?: GraphQLTypes["SortOrder"] | undefined | null
};
	["MeetingDetailsSorting"]: {
		_key?: GraphQLTypes["SortOrder"] | undefined | null,
	_type?: GraphQLTypes["SortOrder"] | undefined | null,
	day?: GraphQLTypes["SortOrder"] | undefined | null,
	time?: GraphQLTypes["SortOrder"] | undefined | null,
	attendance_type?: GraphQLTypes["SortOrder"] | undefined | null
};
	["ID"]: "scalar" & { name: "ID" }
    }
export enum SortOrder {
	ASC = "ASC",
	DESC = "DESC"
}

type ZEUS_VARIABLES = {
	["DateTime"]: ValueTypes["DateTime"];
	["JSON"]: ValueTypes["JSON"];
	["Date"]: ValueTypes["Date"];
	["SanityImageAssetFilter"]: ValueTypes["SanityImageAssetFilter"];
	["Sanity_DocumentFilter"]: ValueTypes["Sanity_DocumentFilter"];
	["IDFilter"]: ValueTypes["IDFilter"];
	["StringFilter"]: ValueTypes["StringFilter"];
	["DatetimeFilter"]: ValueTypes["DatetimeFilter"];
	["FloatFilter"]: ValueTypes["FloatFilter"];
	["SanityImageMetadataFilter"]: ValueTypes["SanityImageMetadataFilter"];
	["GeopointFilter"]: ValueTypes["GeopointFilter"];
	["SanityImageDimensionsFilter"]: ValueTypes["SanityImageDimensionsFilter"];
	["SanityImagePaletteFilter"]: ValueTypes["SanityImagePaletteFilter"];
	["SanityImagePaletteSwatchFilter"]: ValueTypes["SanityImagePaletteSwatchFilter"];
	["BooleanFilter"]: ValueTypes["BooleanFilter"];
	["SanityAssetSourceDataFilter"]: ValueTypes["SanityAssetSourceDataFilter"];
	["SanityImageAssetSorting"]: ValueTypes["SanityImageAssetSorting"];
	["SortOrder"]: ValueTypes["SortOrder"];
	["SanityImageMetadataSorting"]: ValueTypes["SanityImageMetadataSorting"];
	["GeopointSorting"]: ValueTypes["GeopointSorting"];
	["SanityImageDimensionsSorting"]: ValueTypes["SanityImageDimensionsSorting"];
	["SanityImagePaletteSorting"]: ValueTypes["SanityImagePaletteSorting"];
	["SanityImagePaletteSwatchSorting"]: ValueTypes["SanityImagePaletteSwatchSorting"];
	["SanityAssetSourceDataSorting"]: ValueTypes["SanityAssetSourceDataSorting"];
	["SanityFileAssetFilter"]: ValueTypes["SanityFileAssetFilter"];
	["SanityFileAssetSorting"]: ValueTypes["SanityFileAssetSorting"];
	["EventRentalFilter"]: ValueTypes["EventRentalFilter"];
	["ContactFilter"]: ValueTypes["ContactFilter"];
	["EventRentalSorting"]: ValueTypes["EventRentalSorting"];
	["PrayerRequestFilter"]: ValueTypes["PrayerRequestFilter"];
	["PrayerRequestSorting"]: ValueTypes["PrayerRequestSorting"];
	["GiftAssessmentFilter"]: ValueTypes["GiftAssessmentFilter"];
	["GiftAssessmentSorting"]: ValueTypes["GiftAssessmentSorting"];
	["VisitorFeedbackFilter"]: ValueTypes["VisitorFeedbackFilter"];
	["VisitorFeedbackSorting"]: ValueTypes["VisitorFeedbackSorting"];
	["MinistryConnectionFilter"]: ValueTypes["MinistryConnectionFilter"];
	["MinistryConnectionSorting"]: ValueTypes["MinistryConnectionSorting"];
	["AccessibilityRequestFilter"]: ValueTypes["AccessibilityRequestFilter"];
	["AccessibilityRequestSorting"]: ValueTypes["AccessibilityRequestSorting"];
	["NextGenGuardianInquiryFilter"]: ValueTypes["NextGenGuardianInquiryFilter"];
	["NextGenGuardianInquirySorting"]: ValueTypes["NextGenGuardianInquirySorting"];
	["WeExperienceRegistrationFilter"]: ValueTypes["WeExperienceRegistrationFilter"];
	["WeExperienceRegistrationSorting"]: ValueTypes["WeExperienceRegistrationSorting"];
	["ContactSorting"]: ValueTypes["ContactSorting"];
	["EventFilter"]: ValueTypes["EventFilter"];
	["LocalizedStringFilter"]: ValueTypes["LocalizedStringFilter"];
	["LocalizedTextFilter"]: ValueTypes["LocalizedTextFilter"];
	["ImageContentFilter"]: ValueTypes["ImageContentFilter"];
	["ImageFilter"]: ValueTypes["ImageFilter"];
	["GlobalDocumentReferenceFilter"]: ValueTypes["GlobalDocumentReferenceFilter"];
	["SanityImageHotspotFilter"]: ValueTypes["SanityImageHotspotFilter"];
	["SanityImageCropFilter"]: ValueTypes["SanityImageCropFilter"];
	["LocationFilter"]: ValueTypes["LocationFilter"];
	["MinistryFilter"]: ValueTypes["MinistryFilter"];
	["SlugFilter"]: ValueTypes["SlugFilter"];
	["ScriptureFilter"]: ValueTypes["ScriptureFilter"];
	["LocalizedPortableTextFilter"]: ValueTypes["LocalizedPortableTextFilter"];
	["LeaderFilter"]: ValueTypes["LeaderFilter"];
	["FileFilter"]: ValueTypes["FileFilter"];
	["LinkFilter"]: ValueTypes["LinkFilter"];
	["EventSorting"]: ValueTypes["EventSorting"];
	["LocalizedStringSorting"]: ValueTypes["LocalizedStringSorting"];
	["LocalizedTextSorting"]: ValueTypes["LocalizedTextSorting"];
	["ImageContentSorting"]: ValueTypes["ImageContentSorting"];
	["ImageSorting"]: ValueTypes["ImageSorting"];
	["GlobalDocumentReferenceSorting"]: ValueTypes["GlobalDocumentReferenceSorting"];
	["SanityImageHotspotSorting"]: ValueTypes["SanityImageHotspotSorting"];
	["SanityImageCropSorting"]: ValueTypes["SanityImageCropSorting"];
	["LocationSorting"]: ValueTypes["LocationSorting"];
	["LinkSorting"]: ValueTypes["LinkSorting"];
	["LeaderSorting"]: ValueTypes["LeaderSorting"];
	["FileSorting"]: ValueTypes["FileSorting"];
	["DeepDiveFilter"]: ValueTypes["DeepDiveFilter"];
	["DateFilter"]: ValueTypes["DateFilter"];
	["DeepDiveSorting"]: ValueTypes["DeepDiveSorting"];
	["SlugSorting"]: ValueTypes["SlugSorting"];
	["LocalizedPortableTextSorting"]: ValueTypes["LocalizedPortableTextSorting"];
	["MinistrySorting"]: ValueTypes["MinistrySorting"];
	["ScriptureSorting"]: ValueTypes["ScriptureSorting"];
	["PromoBannerFilter"]: ValueTypes["PromoBannerFilter"];
	["PromoBannerSorting"]: ValueTypes["PromoBannerSorting"];
	["TestimonialFilter"]: ValueTypes["TestimonialFilter"];
	["TestimonialSorting"]: ValueTypes["TestimonialSorting"];
	["ResourceFilter"]: ValueTypes["ResourceFilter"];
	["ResourceSorting"]: ValueTypes["ResourceSorting"];
	["DocumentFilter"]: ValueTypes["DocumentFilter"];
	["DocumentSorting"]: ValueTypes["DocumentSorting"];
	["IntFilter"]: ValueTypes["IntFilter"];
	["CrossDatasetReferenceFilter"]: ValueTypes["CrossDatasetReferenceFilter"];
	["MeetingDetailsFilter"]: ValueTypes["MeetingDetailsFilter"];
	["CrossDatasetReferenceSorting"]: ValueTypes["CrossDatasetReferenceSorting"];
	["MeetingDetailsSorting"]: ValueTypes["MeetingDetailsSorting"];
	["ID"]: ValueTypes["ID"];
}