import type { DocumentRecord, StudyChunk, StudyMode, StudyResult } from "@/types/study";

type GraphQLBody<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

export class NhostSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NhostSchemaError";
  }
}

export class NhostAuthExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NhostAuthExpiredError";
  }
}

export function isNhostSchemaError(error: unknown) {
  return error instanceof NhostSchemaError;
}

export function isNhostAuthExpiredError(error: unknown) {
  return error instanceof NhostAuthExpiredError;
}

function isSchemaErrorMessage(message: string) {
  return (
    message.includes("field 'study_") ||
    message.includes("no mutations exist") ||
    message.includes("_insert_input") ||
    message.includes("not found in type")
  );
}

function isAuthExpiredMessage(message: string) {
  return (
    message.includes("JWTExpired") ||
    message.toLowerCase().includes("jwt expired") ||
    message.toLowerCase().includes("could not verify jwt")
  );
}

function getGraphqlUrl() {
  const subdomain =
    process.env.NHOST_SUBDOMAIN || process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
  const region = process.env.NHOST_REGION || process.env.NEXT_PUBLIC_NHOST_REGION;

  if (!subdomain || !region) {
    return null;
  }

  return `https://${subdomain}.graphql.${region}.nhost.run/v1`;
}

export function isServerNhostConfigured() {
  return Boolean(getGraphqlUrl());
}

async function requestGraphQL<T>({
  query,
  variables,
  accessToken
}: {
  query: string;
  variables?: Record<string, unknown>;
  accessToken: string;
}) {
  const graphqlUrl = getGraphqlUrl();

  if (!graphqlUrl) {
    throw new Error("Nhost is not configured.");
  }

  const response = await fetch(graphqlUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({ query, variables })
  });
  const body = (await response.json()) as GraphQLBody<T>;

  if (!response.ok || body.errors?.length) {
    const message = body.errors?.[0]?.message || "Nhost GraphQL request failed.";

    if (isSchemaErrorMessage(message)) {
      throw new NhostSchemaError(message);
    }

    if (isAuthExpiredMessage(message)) {
      throw new NhostAuthExpiredError(message);
    }

    throw new Error(message);
  }

  return body.data as T;
}

export function accessTokenFromRequest(request: Request) {
  const header = request.headers.get("authorization");
  return header?.replace(/^Bearer\s+/i, "").trim() || null;
}

export async function listNhostDocuments(accessToken: string) {
  const data = await requestGraphQL<{
    study_documents: Array<{
      id: string;
      name: string;
      created_at: string;
      chunk_count: number;
      character_count: number;
    }>;
  }>({
    accessToken,
    query: `
      query ListStudyDocuments {
        study_documents(order_by: { created_at: desc }) {
          id
          name
          created_at
          chunk_count
          character_count
        }
      }
    `
  });

  return data.study_documents.map((document) => ({
    id: document.id,
    name: document.name,
    createdAt: document.created_at,
    chunkCount: document.chunk_count,
    characterCount: document.character_count
  }));
}

export async function saveNhostDocument({
  accessToken,
  document,
  chunks
}: {
  accessToken: string;
  document: DocumentRecord;
  chunks: StudyChunk[];
}) {
  await requestGraphQL({
    accessToken,
    query: `
      mutation InsertStudyDocument($document: study_documents_insert_input!, $chunks: [study_chunks_insert_input!]!) {
        insert_study_documents_one(object: $document) {
          id
        }
        insert_study_chunks(objects: $chunks) {
          affected_rows
        }
      }
    `,
    variables: {
      document: {
        id: document.id,
        name: document.name,
        chunk_count: document.chunkCount,
        character_count: document.characterCount
      },
      chunks: chunks.map((chunk) => ({
        id: chunk.id,
        document_id: chunk.documentId,
        chunk_index: chunk.chunkIndex,
        text: chunk.text
      }))
    }
  });
}

export async function loadNhostChunks({
  accessToken,
  documentId
}: {
  accessToken: string;
  documentId?: string;
}) {
  const operation = documentId
    ? "query LoadStudyChunks($documentId: uuid)"
    : "query LoadStudyChunks";
  const whereClause = documentId
    ? "where: { document_id: { _eq: $documentId } }"
    : "";
  const data = await requestGraphQL<{
    study_documents: Array<{
      id: string;
      name: string;
    }>;
    study_chunks: Array<{
      id: string;
      document_id: string;
      chunk_index: number;
      text: string;
    }>;
  }>({
    accessToken,
    query: `
      ${operation} {
        study_documents {
          id
          name
        }
        study_chunks(
          ${whereClause}
          order_by: { chunk_index: asc }
        ) {
          id
          document_id
          chunk_index
          text
        }
      }
    `,
    variables: documentId ? { documentId } : undefined
  });

  const documentNames = new Map(
    data.study_documents.map((document) => [document.id, document.name])
  );

  return data.study_chunks.map((chunk) => ({
    id: chunk.id,
    documentId: chunk.document_id,
    documentName: documentNames.get(chunk.document_id) || "Documento",
    chunkIndex: chunk.chunk_index,
    text: chunk.text
  }));
}

export async function saveNhostStudyMaterial({
  accessToken,
  documentId,
  mode,
  question,
  result
}: {
  accessToken: string;
  documentId?: string;
  mode: StudyMode;
  question: string;
  result: StudyResult;
}) {
  await requestGraphQL({
    accessToken,
    query: `
      mutation InsertStudyMaterial($object: study_materials_insert_input!) {
        insert_study_materials_one(object: $object) {
          id
        }
      }
    `,
    variables: {
      object: {
        document_id: documentId || null,
        mode,
        question,
        title: result.title,
        answer: result.answer,
        mind_map: result.mindMap || null
      }
    }
  });
}

export async function listNhostStudyMaterials(accessToken: string) {
  const data = await requestGraphQL<{
    study_materials: Array<{
      id: string;
      document_id: string | null;
      created_at: string;
      mode: StudyMode;
      question: string | null;
      title: string;
      answer: string;
      mind_map: StudyResult["mindMap"] | null;
    }>;
  }>({
    accessToken,
    query: `
      query ListStudyMaterials {
        study_materials(order_by: { created_at: desc }) {
          id
          document_id
          created_at
          mode
          question
          title
          answer
          mind_map
        }
      }
    `
  });

  return data.study_materials.map((material) => ({
    id: material.id,
    documentId: material.document_id || undefined,
    createdAt: material.created_at,
    mode: material.mode,
    question: material.question || "",
    title: material.title,
    answer: material.answer,
    mindMap: material.mind_map || undefined,
    sources: [],
    folder:
      material.mode === "mindmap"
        ? "Mapas mentales"
        : material.mode === "flashcards"
          ? "Flashcards"
          : material.mode === "math"
            ? "Matematicas"
            : "Material generado"
  }));
}
