import { readFileSync } from 'node:fs';

import { zodToJsonSchema } from 'zod-to-json-schema';

import { collectApiOperations } from './collect.js';
import { OPERATIONS, TAG_DESCRIPTIONS } from './operations.js';

const PACKAGE = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

/** The envelope every success response uses (see shared/utils/response.js). */
const SUCCESS_SCHEMA = {
  type: 'object',
  required: ['data'],
  properties: {
    data: {
      description: 'The payload this endpoint answers with.',
    },
    meta: {
      description: 'Present when the answer is a page: the total, page and page size.',
      type: 'object',
      additionalProperties: true,
    },
  },
};

const ERROR_SCHEMA = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', example: 'ROLE_FORBIDDEN' },
        message: { type: 'string' },
        details: {
          type: 'array',
          items: {
            type: 'object',
            properties: { field: { type: 'string' }, message: { type: 'string' } },
          },
        },
      },
    },
    requestId: { type: 'string' },
  },
};

const ERROR_RESPONSES = {
  400: 'The request did not pass validation; `error.details` names each field.',
  401: 'No session, or a session that expired or was revoked.',
  403: 'The account is signed in but not allowed to do this.',
  404: 'The resource does not exist, or does not belong to the caller.',
  409: 'The request conflicts with the current state of the resource.',
  429: 'Too many requests in the window.',
  500: 'An unexpected server error; the request id ties it to the log line.',
};

const ERROR_STATUSES_BY_NOTE = {
  401: (note) => note.auth === 'bearer',
  403: (note) => (note.roles?.length ?? 0) > 0 || (note.permissions?.length ?? 0) > 0,
};

function jsonSchema(schema) {
  if (!schema) return null;

  const result = zodToJsonSchema(schema, {
    target: 'openApi3',
    $refStrategy: 'none',
    effectStrategy: 'input',
  });

  // `$schema` and an empty `definitions` add noise; the document sets its own version.
  delete result.$schema;
  if (result.definitions && Object.keys(result.definitions).length === 0) delete result.definitions;

  return result;
}

function parametersFor({ note, openApiPath }) {
  const shape = note.schema?.shape ?? {};
  const parameters = [];

  const paramsSchema = jsonSchema(shape.params);
  const declared = new Set();

  for (const [name, schema] of Object.entries(paramsSchema?.properties ?? {})) {
    declared.add(name);
    parameters.push({ name, in: 'path', required: true, schema });
  }

  // A path variable the route reads straight off `req.params`, with no schema
  // to describe it, is still part of the URL and still required.
  for (const match of openApiPath.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    if (declared.has(match[1])) continue;
    parameters.push({ name: match[1], in: 'path', required: true, schema: { type: 'string' } });
  }

  const querySchema = jsonSchema(shape.query);
  for (const [name, schema] of Object.entries(querySchema?.properties ?? {})) {
    parameters.push({
      name,
      in: 'query',
      required: (querySchema.required ?? []).includes(name),
      schema,
    });
  }

  return parameters;
}

function requestBodyFor(note) {
  const body = jsonSchema(note.schema?.shape?.body);
  if (!body) return null;

  return { required: true, content: { 'application/json': { schema: body } } };
}

function responsesFor({ note, operation, openApiPath }) {
  const responses = {
    [operation.status ?? 200]: {
      description: operation.returns ?? 'The result.',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/Success' } } },
    },
  };

  for (const [status, applies] of Object.entries(ERROR_STATUSES_BY_NOTE)) {
    if (applies(note)) responses[status] = { $ref: `#/components/responses/Error${status}` };
  }

  responses[400] = { $ref: '#/components/responses/Error400' };
  // A route with an id in the path can answer "no such thing, or not yours".
  if (openApiPath.includes('{')) responses[404] = { $ref: '#/components/responses/Error404' };
  responses[500] = { $ref: '#/components/responses/Error500' };

  return responses;
}

/**
 * Builds the whole document, and reports the two ways it can fall out of sync
 * with the code: a route nobody described, and a description for a route that
 * no longer exists. The docs test fails on either.
 */
export function buildApiDocs({ config, routeTable }) {
  const operations = collectApiOperations(routeTable);

  const paths = {};
  const undocumented = [];
  const used = new Set();

  for (const entry of operations) {
    const key = `${entry.method} ${entry.fullPath}`;
    const operation = OPERATIONS[key];

    if (!operation) {
      undocumented.push(key);
    } else {
      used.add(key);
    }

    const note = entry.note;
    const doc = {
      tags: [entry.tag],
      summary: operation?.summary ?? `${entry.method} ${entry.fullPath}`,
      ...(operation?.description ? { description: operation.description } : {}),
      operationId: key
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
      parameters: parametersFor({ note, openApiPath: entry.fullPath }),
      responses: responsesFor({ note, operation: operation ?? {}, openApiPath: entry.fullPath }),
    };

    if (doc.parameters.length === 0) delete doc.parameters;

    const body = requestBodyFor(note);
    if (body) doc.requestBody = body;

    if (note.auth === 'bearer') doc.security = [{ bearerAuth: [] }];

    if (operation?.deprecated) doc.deprecated = true;

    paths[entry.fullPath] = { ...(paths[entry.fullPath] ?? {}), [entry.method.toLowerCase()]: doc };
  }

  const unused = Object.keys(OPERATIONS).filter((key) => !used.has(key));

  const tags = [...new Set(routeTable.map((entry) => entry.tag))].map((name) => ({
    name,
    ...(TAG_DESCRIPTIONS[name] ? { description: TAG_DESCRIPTIONS[name] } : {}),
  }));

  const document = {
    openapi: '3.1.0',
    info: {
      title: 'Marketplace API',
      version: PACKAGE.version,
      description:
        'The REST API behind the marketplace: catalogue, cart, multi-vendor checkout, ' +
        'orders, returns, the ledger, chat and the admin panels. Every body, query and ' +
        'path variable below is generated from the Zod schema the route validates with. ' +
        '`GET /health` sits outside this prefix and is not part of this document.',
    },
    servers: [{ url: config.apiPrefix }],
    tags,
    paths,
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'The access token from POST /auth/login, sent as `Authorization: Bearer <token>`. ' +
            'It lives 15 minutes; POST /auth/refresh renews it with the httpOnly cookie.',
        },
      },
      schemas: { Success: SUCCESS_SCHEMA, Error: ERROR_SCHEMA },
      responses: Object.fromEntries(
        Object.entries(ERROR_RESPONSES).map(([status, description]) => [
          `Error${status}`,
          {
            description,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
          },
        ]),
      ),
    },
  };

  return { document, undocumented, unused, operationCount: operations.length };
}
